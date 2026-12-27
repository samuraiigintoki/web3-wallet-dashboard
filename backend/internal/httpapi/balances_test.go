package httpapi

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"math/big"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/samuraiigintoki/web3-wallet-dashboard/backend/internal/chain"
	"github.com/samuraiigintoki/web3-wallet-dashboard/backend/internal/contract"
	"github.com/samuraiigintoki/web3-wallet-dashboard/backend/internal/user"
	"github.com/samuraiigintoki/web3-wallet-dashboard/backend/internal/wallet"
)

// stubBalanceReader answers with a scripted balance per address, or fails the
// whole sweep when err is set. Every address it was asked for is kept, so a
// test can prove the route never reads a wallet it was not allowed to see.
type stubBalanceReader struct {
	balances map[string]*big.Int
	err      error
	asked    []string
}

func (s *stubBalanceReader) BalanceAt(ctx context.Context, address string) (*big.Int, error) {
	if err := ctx.Err(); err != nil {
		return nil, err
	}
	s.asked = append(s.asked, address)
	if s.err != nil {
		return nil, s.err
	}
	value, ok := s.balances[strings.ToLower(address)]
	if !ok {
		return big.NewInt(0), nil
	}
	return value, nil
}

type balancesHarness struct {
	t      *testing.T
	router http.Handler
	reader *stubBalanceReader
}

func newBalancesHarness(t *testing.T, reader *stubBalanceReader) *balancesHarness {
	t.Helper()

	chainRepo := chain.NewInMemoryRepository()
	chainRepo.Seed(
		chain.Chain{ChainID: 1, Name: "Ethereum", Symbol: "ETH", Enabled: true},
		chain.Chain{ChainID: 137, Name: "Polygon", Symbol: "POL", Enabled: true},
		chain.Chain{ChainID: 11155111, Name: "Sepolia", Symbol: "ETH", IsTestnet: true, Enabled: true},
	)
	chainSvc := chain.NewService(chainRepo)

	walletSvc := wallet.NewService(wallet.NewInMemoryWalletRepo(), chainSvc)
	userSvc := user.NewService(user.NewInMemoryRepository())

	var balances WalletBalanceReader
	if reader != nil {
		balances = reader
	}

	router := NewRouter(walletSvc, userSvc, chainSvc, contract.NewService(contract.NewInMemoryRepository(), chainSvc),
		testEventReader(), balances, testLogger(), &stubReadinessChecker{}, unlimitedRateLimiter(), unlimitedRateLimiter())
	return &balancesHarness{t: t, router: router, reader: reader}
}

func (h *balancesHarness) do(method, path, body, token string) (int, []byte) {
	h.t.Helper()

	req, err := http.NewRequest(method, path, strings.NewReader(body))
	if err != nil {
		h.t.Fatalf("build request: %v", err)
	}
	if body != "" {
		req.Header.Set("Content-Type", "application/json")
	}
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	rec := httptest.NewRecorder()
	h.router.ServeHTTP(rec, req)
	return rec.Code, rec.Body.Bytes()
}

func (h *balancesHarness) token(email string) string {
	h.t.Helper()

	creds := fmt.Sprintf(`{"email":%q,"password":%q}`, email, testPassword)
	if code, body := h.do(http.MethodPost, "/api/v1/auth/register", creds, ""); code != http.StatusCreated {
		h.t.Fatalf("register %s: expected 201, got %d body=%s", email, code, body)
	}
	code, body := h.do(http.MethodPost, "/api/v1/auth/login", creds, "")
	if code != http.StatusOK {
		h.t.Fatalf("login %s: expected 200, got %d body=%s", email, code, body)
	}
	var env LoginResponseEnvelope
	if err := json.Unmarshal(body, &env); err != nil {
		h.t.Fatalf("decode login envelope: %v", err)
	}
	return env.Data.Token
}

func (h *balancesHarness) createWallet(token, address string, chainID int64) {
	h.t.Helper()

	body := fmt.Sprintf(`{"address":%q,"chainId":%d,"label":"Treasury"}`, address, chainID)
	if code, response := h.do(http.MethodPost, "/api/v1/wallets", body, token); code != http.StatusCreated {
		h.t.Fatalf("create wallet %s: expected 201, got %d body=%s", address, code, response)
	}
}

func (h *balancesHarness) balances(token string) (int, []WalletBalanceResponse, []byte) {
	h.t.Helper()

	code, body := h.do(http.MethodGet, "/api/v1/wallets/balances", "", token)
	if code != http.StatusOK {
		return code, nil, body
	}
	var env WalletBalanceListEnvelope
	if err := json.Unmarshal(body, &env); err != nil {
		h.t.Fatalf("decode balances envelope: %v", err)
	}
	return code, env.Data, body
}

func TestWalletBalances_RequiresSession(t *testing.T) {
	h := newBalancesHarness(t, &stubBalanceReader{})

	code, body := h.do(http.MethodGet, "/api/v1/wallets/balances", "", "")
	if code != http.StatusUnauthorized {
		t.Fatalf("status = %d, want 401 (body=%s)", code, body)
	}
}

func TestWalletBalances_NotConfiguredAnswers503(t *testing.T) {
	h := newBalancesHarness(t, nil)
	token := h.token("balances-unconfigured@example.com")

	code, body := h.do(http.MethodGet, "/api/v1/wallets/balances", "", token)
	if code != http.StatusServiceUnavailable {
		t.Fatalf("status = %d, want 503 (body=%s)", code, body)
	}
	if !strings.Contains(string(body), CodeServiceUnavailable) {
		t.Errorf("body %s does not carry %s", body, CodeServiceUnavailable)
	}
}

func TestWalletBalances_ReportsWeiAndUnsupportedChain(t *testing.T) {
	sepoliaWallet := "0x1111111111111111111111111111111111111111"
	polygonWallet := "0x2222222222222222222222222222222222222222"

	reader := &stubBalanceReader{balances: map[string]*big.Int{
		sepoliaWallet: big.NewInt(1500000000000000000),
		polygonWallet: big.NewInt(7),
	}}
	h := newBalancesHarness(t, reader)
	token := h.token("balances-rows@example.com")
	h.createWallet(token, sepoliaWallet, 11155111)
	h.createWallet(token, polygonWallet, 137)

	code, rows, body := h.balances(token)
	if code != http.StatusOK {
		t.Fatalf("status = %d, want 200 (body=%s)", code, body)
	}
	if len(rows) != 2 {
		t.Fatalf("rows = %d, want 2", len(rows))
	}

	byAddress := map[string]WalletBalanceResponse{}
	for _, row := range rows {
		byAddress[row.Address] = row
	}

	sepoliaRow := byAddress[sepoliaWallet]
	if sepoliaRow.Status != balanceStatusOK {
		t.Errorf("sepolia status = %q, want %q", sepoliaRow.Status, balanceStatusOK)
	}
	if sepoliaRow.Balance == nil || *sepoliaRow.Balance != "1500000000000000000" {
		t.Errorf("sepolia balance = %v, want the wei string", sepoliaRow.Balance)
	}
	if sepoliaRow.ChainID != 11155111 {
		t.Errorf("sepolia chainId = %d, want 11155111", sepoliaRow.ChainID)
	}

	polygonRow := byAddress[polygonWallet]
	if polygonRow.Status != balanceStatusUnsupportedChain {
		t.Errorf("polygon status = %q, want %q", polygonRow.Status, balanceStatusUnsupportedChain)
	}
	if polygonRow.Balance != nil {
		t.Errorf("polygon balance = %v, want null", *polygonRow.Balance)
	}

	// The endpoint is only asked about the chain it serves.
	if len(reader.asked) != 1 || reader.asked[0] != sepoliaWallet {
		t.Errorf("reader asked for %v, want only the Sepolia wallet", reader.asked)
	}
}

func TestWalletBalances_IsOwnerScoped(t *testing.T) {
	address := "0x3333333333333333333333333333333333333333"
	reader := &stubBalanceReader{balances: map[string]*big.Int{strings.ToLower(address): big.NewInt(42)}}
	h := newBalancesHarness(t, reader)

	owner := h.token("balances-owner@example.com")
	other := h.token("balances-other@example.com")
	h.createWallet(owner, address, 11155111)

	code, rows, body := h.balances(other)
	if code != http.StatusOK {
		t.Fatalf("other account status = %d, want 200 (body=%s)", code, body)
	}
	if len(rows) != 0 {
		t.Fatalf("other account rows = %d, want 0", len(rows))
	}
	if len(reader.asked) != 0 {
		t.Errorf("reader was asked for %v, want no chain read for a wallet the caller does not own", reader.asked)
	}
}

func TestWalletBalances_EmptyAccountAnswersEmptyArray(t *testing.T) {
	h := newBalancesHarness(t, &stubBalanceReader{})
	token := h.token("balances-empty@example.com")

	code, _, body := h.balances(token)
	if code != http.StatusOK {
		t.Fatalf("status = %d, want 200 (body=%s)", code, body)
	}
	if !strings.Contains(string(body), `"data":[]`) {
		t.Errorf("body %s does not carry an empty data array", body)
	}
}

func TestWalletBalances_ChainFailureAnswers503(t *testing.T) {
	reader := &stubBalanceReader{err: errors.New("rpc unreachable")}
	h := newBalancesHarness(t, reader)
	token := h.token("balances-rpc-down@example.com")
	h.createWallet(token, "0x4444444444444444444444444444444444444444", 11155111)

	code, body := h.do(http.MethodGet, "/api/v1/wallets/balances", "", token)
	if code != http.StatusServiceUnavailable {
		t.Fatalf("status = %d, want 503 (body=%s)", code, body)
	}
	if strings.Contains(string(body), "rpc unreachable") {
		t.Errorf("body %s leaks the upstream error", body)
	}
}
