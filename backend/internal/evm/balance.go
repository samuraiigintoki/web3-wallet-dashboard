package evm

import (
	"context"
	"errors"
	"fmt"
	"math/big"

	"github.com/ethereum/go-ethereum/common"
)

// BalanceAt returns an account's balance in wei at the latest block.
//
// The value crosses the boundary as the endpoint reports it: no caching and no
// conversion to a display unit, so a caller cannot mistake a rounded number for
// the on-chain one.
func (c *Client) BalanceAt(ctx context.Context, address string) (*big.Int, error) {
	if c == nil || c.reader == nil {
		return nil, errors.New("evm: chain reader is nil")
	}
	if !common.IsHexAddress(address) {
		return nil, fmt.Errorf("evm: invalid address %q", address)
	}
	balance, err := c.reader.BalanceAt(ctx, address)
	if err != nil {
		return nil, fmt.Errorf("evm: read balance of %s: %w", address, err)
	}
	return balance, nil
}
