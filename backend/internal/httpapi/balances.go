package httpapi

import (
	"context"
	"math/big"
	"net/http"
	"time"

	"github.com/samuraiigintoki/web3-wallet-dashboard/backend/internal/wallet"
)

// balanceReadTimeout bounds one sweep over the caller's wallets, so a slow
// endpoint answers as a failed read instead of holding the request open.
const balanceReadTimeout = 8 * time.Second

// balanceStatus values a row can carry. A wallet on a chain the endpoint does
// not serve is reported as itself rather than as a failure, because nothing is
// wrong: this deployment only reads Sepolia.
const (
	balanceStatusOK               = "ok"
	balanceStatusUnsupportedChain = "unsupported_chain"
)

// WalletBalanceReader is the chain read this route consumes, defined on the
// consumer side like the other dependencies in this package.
type WalletBalanceReader interface {
	BalanceAt(ctx context.Context, address string) (*big.Int, error)
}

// WalletBalanceResponse is one wallet's balance. Balance is a decimal wei
// string and is null unless Status is ok: a uint256 does not fit a JSON number
// a browser can show exactly.
type WalletBalanceResponse struct {
	WalletID int64   `json:"walletId"`
	Address  string  `json:"address"`
	ChainID  int64   `json:"chainId"`
	Status   string  `json:"status"`
	Balance  *string `json:"balance"`
}

// WalletBalanceListEnvelope is the collection shape the other lists use, with
// no pagination: the sweep covers every wallet the caller owns.
type WalletBalanceListEnvelope struct {
	Data []WalletBalanceResponse `json:"data"`
}

// The list cap wallet.Service.List enforces, so the sweep is one page.
const balanceSweepPageSize = 100

func (h *Handler) listWalletBalances(w http.ResponseWriter, r *http.Request) {
	u, ok := h.currentUser(w, r)
	if !ok {
		return
	}

	if h.balances == nil {
		writeError(w, http.StatusServiceUnavailable, CodeServiceUnavailable, "balance reads are not configured on this deployment", nil)
		return
	}

	wallets, _, err := h.walletSvc.List(r.Context(), u.ID, wallet.WalletFilter{Page: 1, PageSize: balanceSweepPageSize})
	if err != nil {
		writeError(w, http.StatusInternalServerError, CodeInternalError, "internal server error", nil)
		return
	}

	ctx, cancel := context.WithTimeout(r.Context(), balanceReadTimeout)
	defer cancel()

	rows := make([]WalletBalanceResponse, 0, len(wallets))
	for _, wl := range wallets {
		row := WalletBalanceResponse{
			WalletID: wl.ID,
			Address:  wl.Address,
			ChainID:  wl.ChainID,
			Status:   balanceStatusOK,
		}

		if wl.ChainID != sepoliaChainID {
			row.Status = balanceStatusUnsupportedChain
			rows = append(rows, row)
			continue
		}

		balance, err := h.balances.BalanceAt(ctx, wl.Address)
		if err != nil {
			// One unreadable wallet fails the sweep: a partial list would show
			// a missing balance as if the chain had said nothing.
			writeError(w, http.StatusServiceUnavailable, CodeServiceUnavailable, "the chain endpoint could not be read", nil)
			return
		}

		value := balance.String()
		row.Balance = &value
		rows = append(rows, row)
	}

	writeJSON(w, http.StatusOK, WalletBalanceListEnvelope{Data: rows})
}
