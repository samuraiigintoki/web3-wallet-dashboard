package evm

import (
	"context"
	"errors"
	"math/big"
	"testing"
)

const balanceTestAddress = "0x5b324f41e5889cf94cba8e909089683a1a97c318"

func TestClient_BalanceAt_ReturnsTheWeiValue(t *testing.T) {
	want := big.NewInt(123456789)
	var asked string
	client, err := newWithReader(context.Background(), fakeReader{
		chainID:    sepoliaChainID,
		balance:    want,
		balanceFor: &asked,
	}, sepoliaChainID)
	if err != nil {
		t.Fatalf("newWithReader() = %v", err)
	}

	got, err := client.BalanceAt(context.Background(), balanceTestAddress)
	if err != nil {
		t.Fatalf("BalanceAt() = %v", err)
	}
	if got.Cmp(want) != 0 {
		t.Fatalf("BalanceAt() = %s, want %s", got, want)
	}
	if asked != balanceTestAddress {
		t.Fatalf("reader asked for %q, want %q", asked, balanceTestAddress)
	}
}

func TestClient_BalanceAt_RefusesBadAddressAndRPCError(t *testing.T) {
	client, err := newWithReader(context.Background(), fakeReader{
		chainID:    sepoliaChainID,
		balanceErr: errors.New("rpc down"),
	}, sepoliaChainID)
	if err != nil {
		t.Fatalf("newWithReader() = %v", err)
	}

	if _, err := client.BalanceAt(context.Background(), "not-an-address"); err == nil {
		t.Fatal("BalanceAt() with a malformed address: want an error")
	}
	if _, err := client.BalanceAt(context.Background(), balanceTestAddress); err == nil {
		t.Fatal("BalanceAt() with a failing reader: want an error")
	}
	if _, err := (*Client)(nil).BalanceAt(context.Background(), balanceTestAddress); err == nil {
		t.Fatal("BalanceAt() on a nil client: want an error")
	}
}
