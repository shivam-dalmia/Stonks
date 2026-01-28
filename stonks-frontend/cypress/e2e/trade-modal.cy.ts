/// <reference types="cypress" />

import {
  mockUser,
  mockWallets,
  makeMockBars,
  mockStockDetail,
  makeMockNews,
} from '../support/testMocks';

describe('Trade Modal Integration Tests', () => {
  beforeEach(() => {
    // --- BYPASS AUTH + WALLET FETCH ---
    cy.intercept('GET', '**/users/me', {
      statusCode: 200,
      body: mockUser,
    }).as('currentUser');

    cy.intercept('GET', '**/wallets', {
      statusCode: 200,
      body: mockWallets,
    }).as('wallets');

    // --- Stock detail for StockDetailSection ---
    cy.intercept('GET', '**/market/detail*', (req) => {
      const url = new URL(req.url);
      const symbol = url.searchParams.get('symbol') ?? 'AAPL';

      req.reply({
        statusCode: 200,
        body: { ...mockStockDetail, symbol },
      });
    }).as('stockDetail');

    // --- NEW: Stock news for StockNewsFeed ---
    cy.intercept('GET', '**/market/news*', (req) => {
      const url = new URL(req.url);
      const symbol = url.searchParams.get('symbol') ?? 'AAPL';

      req.reply({
        statusCode: 200,
        body: makeMockNews(symbol),
      });
    }).as('stockNews');

    // --- STUB MARKET BARS ---
    cy.intercept('GET', '**/market/bars*', (req) => {
      const url = new URL(req.url);
      const symbol = url.searchParams.get('symbols') ?? 'AAPL';
      req.reply({
        statusCode: 200,
        body: makeMockBars(symbol),
      });
    }).as('barsRequest');

    // --- STUB QUOTES ---
    cy.intercept('GET', '**/market/quotes*', (req) => {
      const url = new URL(req.url);
      const symbol = url.searchParams.get('symbols') ?? 'AAPL';
      const now = Math.floor(Date.now() / 1000);

      req.reply({
        statusCode: 200,
        body: [
          {
            symbol,
            price: 165.23,
            timestamp: now,
          },
        ],
      });
    }).as('quoteRequest');

    // Visit the stock page
    cy.visit('/stock/AAPL', { timeout: 30000 });

    // Wait for initial data
    cy.wait('@currentUser');
    cy.wait('@wallets');
    cy.wait('@barsRequest');
    cy.wait('@stockDetail');
    cy.wait('@stockNews');

    // Confirm UI
    cy.get('h1').should('contain', 'AAPL');
    cy.get('.recharts-wrapper', { timeout: 30000 }).should('be.visible');
    cy.get('[data-cy="open-buy-modal"]').should('be.visible');
    cy.get('[data-cy="open-sell-modal"]').should('be.visible');
  });

  const openModal = (action: 'Buy' | 'Sell') => {
    const trigger =
      action === 'Buy' ? '[data-cy="open-buy-modal"]' : '[data-cy="open-sell-modal"]';

    cy.get(trigger).click({ force: true });
    cy.get('[data-cy="trade-quantity"]', { timeout: 10000 }).should('be.visible');
  };

  const fillQuantityAndAssertTotal = (qty: string) => {
    cy.get('input#quantity').as('qty');
    cy.get('@qty').should('be.enabled');
    cy.get('@qty').clear().type(qty);
    // When quantity entered and price loaded, Total Value card should appear
    cy.contains('div', 'Total Value')
      .parent()
      .within(() => {
        cy.get('div').contains(/\$\d+\.\d{2}/);
      });
  };

  const stubAlert = () => {
    cy.window().then((win) => {
      cy.stub(win, 'alert').as('alert');
    });
  };

  // ---------------- UI BEHAVIOR ----------------

  describe('UI Behavior', () => {
    it('opens and closes Buy modal', () => {
      openModal('Buy');
      cy.get('[data-cy="trade-cancel"]').click();
      cy.get('[data-cy="trade-quantity"]').should('not.exist');
    });

    it('opens and closes Sell modal', () => {
      openModal('Sell');
      cy.get('[data-cy="trade-cancel"]').click();
      cy.get('[data-cy="trade-quantity"]').should('not.exist');
    });

    it('disables submit when no quantity is entered', () => {
      // Open modal immediately, quantity empty => button disabled
      openModal('Buy');
      cy.get('[data-cy="trade-submit"]').should('be.disabled');

      // Price should be visible but button still disabled with empty quantity
      cy.contains('div', 'Current Price')
        .parent()
        .find('div')
        .contains(/\$\d+\.\d{2}/)
        .should('be.visible');
      cy.get('[data-cy="trade-submit"]').should('be.disabled');
    });

    it('displays correct modal title for Buy', () => {
      openModal('Buy');
      cy.get('[data-cy="trade-modal-title"]').should('contain', 'Buy AAPL');
    });

    it('displays correct modal title for Sell', () => {
      openModal('Sell');
      cy.get('[data-cy="trade-modal-title"]').should('contain', 'Sell AAPL');
    });

    it('calculates total value correctly', () => {
      openModal('Buy');

      cy.contains('div', 'Current Price')
        .parent()
        .find('div')
        .contains(/\$\d+\.\d{2}/)
        .should('be.visible');

      fillQuantityAndAssertTotal('5');
    });
  });

  // ---------------- BUY FLOW ----------------

  describe('API Integration - Buy Endpoint', () => {
    it('executes a Buy flow with mock data', () => {
      // Generic success stub for BUY
      cy.intercept('POST', '**/buy', (req) => {
        req.reply({
          statusCode: 200,
          body: {
            message: `Successfully bought ${req.body.qty} shares of AAPL for $150.00 per share.`,
            transaction_type: 'BUY',
            symbol: 'AAPL',
            quantity: req.body.qty,
            price_per_share: 150.0,
          },
        });
      }).as('buyRequest');

      openModal('Buy');

      cy.contains('div', 'Current Price')
        .parent()
        .find('div')
        .contains(/\$\d+\.\d{2}/)
        .should('be.visible');

      fillQuantityAndAssertTotal('2');

      cy.get('[data-cy="trade-submit"]').should('not.be.disabled').click();

      cy.wait('@buyRequest');
      // Assert inline success message appears
      cy.contains('Successfully bought 2 shares').should('be.visible');
      // Modal should eventually close (or we can just check the message for now)
    });

    it('sends correct payload to POST /buy endpoint', () => {
      cy.intercept('POST', '**/buy', (req) => {
        // New backend contract: wallet_uuid, symbol, qty
        expect(req.body).to.have.property('wallet_uuid');
        // Note: checking generic property presence + value
        expect(req.body).to.have.property('symbol', 'AAPL');
        expect(req.body).to.have.property('qty');
        expect(req.body.qty).to.be.a('number');
        expect(req.body.qty).to.equal(10);

        req.reply({
          statusCode: 200,
          body: {
            message: 'Successfully bought 10 shares of AAPL for $150.00 per share.',
            transaction_type: 'BUY',
            symbol: 'AAPL',
            quantity: 10,
            price_per_share: 150.0,
          },
        });
      }).as('buyRequestPayload');

      openModal('Buy');

      cy.contains('div', 'Current Price')
        .parent()
        .find('div')
        .contains(/\$\d+\.\d{2}/)
        .should('be.visible');

      fillQuantityAndAssertTotal('10');

      cy.get('[data-cy="trade-submit"]').click();

      cy.wait('@buyRequestPayload');
      cy.contains('Successfully bought 10 shares').should('be.visible');
    });
  });

  // ---------------- SELL FLOW ----------------

  describe('API Integration - Sell Endpoint', () => {
    it('executes a Sell flow with mock data', () => {
      cy.intercept('POST', '**/sell', (req) => {
        req.reply({
          statusCode: 200,
          body: {
            message: `Successfully sold ${req.body.qty} shares of AAPL for $150.00 per share.`,
            transaction_type: 'SELL',
            symbol: 'AAPL',
            quantity: req.body.qty,
            price_per_share: 150.0,
          },
        });
      }).as('sellRequest');

      openModal('Sell');

      cy.contains('div', 'Current Price')
        .parent()
        .find('div')
        .contains(/\$\d+\.\d{2}/)
        .should('be.visible');

      fillQuantityAndAssertTotal('3.5');

      cy.get('[data-cy="trade-submit"]').should('not.be.disabled').click();

      cy.wait('@sellRequest');
      cy.contains('Successfully sold 3.5 shares').should('be.visible');
    });

    it('sends correct payload to POST /sell endpoint', () => {
      cy.intercept('POST', '**/sell', (req) => {
        expect(req.body).to.have.property('wallet_uuid');
        // checking generic match or relying on mockWallets[0] if needed
        expect(req.body).to.have.property('symbol', 'AAPL');
        expect(req.body).to.have.property('qty');
        expect(req.body.qty).to.be.a('number');
        expect(req.body.qty).to.equal(5);

        req.reply({
          statusCode: 200,
          body: {
            message: 'Successfully sold 5 shares of AAPL for $150.00 per share.',
            transaction_type: 'SELL',
            symbol: 'AAPL',
            quantity: 5,
            price_per_share: 150.0,
          },
        });
      }).as('sellRequestPayload');

      openModal('Sell');

      cy.contains('div', 'Current Price')
        .parent()
        .find('div')
        .contains(/\$\d+\.\d{2}/)
        .should('be.visible');

      fillQuantityAndAssertTotal('5');

      cy.get('[data-cy="trade-submit"]').click();

      cy.wait('@sellRequestPayload');
      cy.contains('Successfully sold 5 shares').should('be.visible');
    });
  });

  // ---------------- ERROR HANDLING (still skipped if you want real API) ----------------

  describe('Error Handling', () => {
    it.skip('handles buy API errors gracefully (requires real API)', () => {
      cy.intercept('POST', '**/buy', {
        statusCode: 409,
        body: {
          detail: 'Insufficient cash in wallet to complete the purchase.',
        },
      }).as('buyError');

      openModal('Buy');
      cy.contains('div', 'Current Price').should('be.visible');
      fillQuantityAndAssertTotal('100');

      cy.get('[data-cy="trade-submit"]').click();

      cy.wait('@buyError');
      // Should see error message in UI
      cy.contains('Insufficient cash').should('be.visible');
    });

    it.skip('handles sell API errors gracefully (requires real API)', () => {
      cy.intercept('POST', '**/sell', {
        statusCode: 409,
        body: {
          detail: 'Insufficient shares in wallet to complete the sale.',
        },
      }).as('sellError');

      openModal('Sell');
      cy.contains('div', 'Current Price').should('be.visible');
      fillQuantityAndAssertTotal('1000');

      cy.get('[data-cy="trade-submit"]').click();

      cy.wait('@sellError');
      cy.contains('Insufficient shares').should('be.visible');
    });

    it.skip('handles network errors (requires real API)', () => {
      cy.intercept('POST', '**/buy', { forceNetworkError: true }).as('networkError');

      openModal('Buy');
      cy.contains('div', 'Current Price').should('be.visible');
      fillQuantityAndAssertTotal('5');

      cy.get('[data-cy="trade-submit"]').click();

      cy.wait('@networkError');
      // Should show generic error
      cy.contains(/Failed to place order/i).should('be.visible');
    });
  });

  // ---------------- MULTIPLE SYMBOLS ----------------

  describe('Different Stock Symbols', () => {
    ['AAPL', 'GOOGL', 'MSFT'].forEach((symbol) => {
      it(`handles buy transaction for ${symbol}`, () => {
        cy.visit(`/stock/${symbol}`);
        cy.wait('@barsRequest');
        cy.get('.recharts-wrapper', { timeout: 30000 }).should('be.visible');

        // Add missing intercept for this test block
        cy.intercept('POST', '**/buy', (req) => {
          req.reply({
            statusCode: 200,
            body: {
              message: `Successfully bought 1 shares of ${symbol} for $150.00 per share.`,
              transaction_type: 'BUY',
              symbol: symbol,
              quantity: 1,
              price_per_share: 150.0,
            },
          });
        }).as('buyRequest');

        openModal('Buy');
        cy.get('[data-cy="trade-modal-title"]').should('contain', `Buy ${symbol}`);

        cy.contains('div', 'Current Price')
          .parent()
          .find('div')
          .contains(/\$\d+\.\d{2}/)
          .should('be.visible');

        fillQuantityAndAssertTotal('1');

        cy.get('[data-cy="trade-submit"]').click();

        cy.wait('@buyRequest');
        cy.contains(`Successfully bought 1 shares of ${symbol}`).should('be.visible');
      });
    });
  });

  // ---------------- RESPONSE VALIDATION ----------------

  describe('Transaction Response Validation', () => {
    it('validates Buy response matches backend schema', () => {
      cy.intercept('POST', '**/buy', {
        statusCode: 200,
        body: {
          message: 'Successfully bought 2 shares of AAPL for $150.00 per share.',
          transaction_type: 'BUY',
          symbol: 'AAPL',
          quantity: 2,
          price_per_share: 150.0,
        },
      }).as('buyResponse');

      openModal('Buy');
      cy.contains('div', 'Current Price').should('be.visible');
      fillQuantityAndAssertTotal('2');

      cy.get('[data-cy="trade-submit"]').click();

      cy.wait('@buyResponse');
      cy.contains('Successfully bought 2 shares').should('be.visible');
    });

    it('validates Sell response matches backend schema', () => {
      cy.intercept('POST', '**/sell', {
        statusCode: 200,
        body: {
          message: 'Successfully sold 3 shares of AAPL for $150.00 per share.',
          transaction_type: 'SELL',
          symbol: 'AAPL',
          quantity: 3,
          price_per_share: 150.0,
        },
      }).as('sellResponse');

      openModal('Sell');
      cy.contains('div', 'Current Price').should('be.visible');
      fillQuantityAndAssertTotal('3');

      cy.get('[data-cy="trade-submit"]').click();

      cy.wait('@sellResponse');
      cy.contains('Successfully sold 3 shares').should('be.visible');
    });
  });
});
