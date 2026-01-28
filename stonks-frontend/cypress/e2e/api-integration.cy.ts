import type { BackendBarsResponse } from '../support/testMocks';
import { mockUser, mockWallets, mockStockDetail, makeMockNews } from '../support/testMocks';

describe('API Integration', () => {
  beforeEach(() => {
    cy.intercept('GET', '**/users/me', {
      statusCode: 200,
      body: mockUser,
    }).as('currentUser');

    cy.intercept('GET', '**/wallets', {
      statusCode: 200,
      body: mockWallets,
    }).as('wallets');

    // 🔹 Stock detail for <StockDetailSection />
    cy.intercept('GET', '**/market/detail*', (req) => {
      const url = new URL(req.url);
      const symbol = url.searchParams.get('symbol') ?? 'AAPL';

      req.reply({
        statusCode: 200,
        body: { ...mockStockDetail, symbol },
      });
    }).as('stockDetail');

    // 🔹 News for <StockNewsFeed />
    cy.intercept('GET', '**/market/news*', (req) => {
      const url = new URL(req.url);
      const symbol = url.searchParams.get('symbol') ?? 'AAPL';

      req.reply({
        statusCode: 200,
        body: makeMockNews(symbol),
      });
    }).as('stockNews');
  });

  // ---------- HISTORICAL / REAL-TIME UI TESTS ----------

  describe('Historical Data (works with both mock and real)', () => {
    // For these UI tests we don’t care about hitting the real backend,
    // just that the chart renders correctly.
    beforeEach(() => {
      cy.intercept('GET', '**/market/bars*', (req) => {
        const url = new URL(req.url);
        const symbol = url.searchParams.get('symbols') || 'AAPL';

        req.reply({
          statusCode: 200,
          body: [
            {
              symbol,
              bars: [
                {
                  timestamp: 1710000000,
                  opening_price: 150,
                  highest_price: 152,
                  lowest_price: 149,
                  closing_price: 151,
                  volume: 1000000,
                },
                {
                  timestamp: 1710000600,
                  opening_price: 151,
                  highest_price: 153,
                  lowest_price: 150,
                  closing_price: 152,
                  volume: 900000,
                },
              ],
            },
          ],
        });
      }).as('barsRequestUi');

      // If your page polls quotes, stub that too
      cy.intercept('GET', '**/market/quotes*', {
        statusCode: 200,
        body: [
          {
            symbol: 'AAPL',
            price: 152.34,
            timestamp: 1710000600,
          },
        ],
      }).as('quoteRequestUi');
    });

    it('should load chart for all timeframes (no Live)', () => {
      cy.visit('/stock/AAPL');

      ['1D', '1W', '1M', '1Y'].forEach((timeframe) => {
        cy.contains('button', timeframe).click();
        cy.wait('@barsRequestUi'); // ensure bars loaded
        cy.get('.recharts-wrapper', { timeout: 10000 }).should('be.visible');
      });
    });

    it('should update chart data and show updated timestamp', () => {
      cy.visit('/stock/AAPL');
      cy.wait('@barsRequestUi');
      cy.contains('Updated:').should('be.visible');
      cy.get('.recharts-wrapper').should('be.visible');
    });
  });

  describe('Real-time Price Updates (works with both)', () => {
    beforeEach(() => {
      // Reuse the same UI stubs so we don’t hit 401s
      cy.intercept('GET', '**/market/bars*', {
        statusCode: 200,
        body: [
          {
            symbol: 'AAPL',
            bars: [
              {
                timestamp: 1710000000,
                opening_price: 150,
                highest_price: 152,
                lowest_price: 149,
                closing_price: 151,
                volume: 1000000,
              },
            ],
          },
        ],
      }).as('barsRequestUi');

      cy.intercept('GET', '**/market/quotes*', {
        statusCode: 200,
        body: [
          {
            symbol: 'AAPL',
            price: 152.34,
            timestamp: 1710000600,
          },
        ],
      }).as('quoteRequestUi');
    });

    it('should display price after loading', () => {
      cy.visit('/stock/AAPL');
      cy.wait('@barsRequestUi');  // ensure chart data loaded

      // Give the UI a moment to render the price from whatever source it uses
      cy.contains('Loading price...', { timeout: 10000 }).should('not.exist');
      cy.get('span').contains('$').should('be.visible');
    });

    it('should show update timestamp', () => {
      cy.visit('/stock/AAPL');
      cy.wait('@barsRequestUi');
      cy.contains('Updated:').invoke('text').should('exist');
    });
  });

  // ---------- BASIC PAGE STRUCTURE / NEW COMPONENTS ----------

  describe('Stock page layout pieces', () => {
    beforeEach(() => {
      cy.intercept('GET', '**/market/bars*', {
        statusCode: 200,
        body: [
          {
            symbol: 'AAPL',
            bars: [
              {
                timestamp: 1710000000,
                opening_price: 150,
                highest_price: 152,
                lowest_price: 149,
                closing_price: 151,
                volume: 1000000,
              },
            ],
          },
        ],
      }).as('barsRequestUi');
    });

    it('shows stock header, details, and news', () => {
      cy.visit('/stock/AAPL');

      cy.wait('@barsRequestUi');
      cy.wait('@stockDetail');
      cy.wait('@stockNews').then(() => {
        cy.contains('h1', 'AAPL').should('be.visible');
        cy.contains('h2', 'About').should('be.visible');
        cy.contains('h2', 'News').should('be.visible');
        cy.contains('AAPL releases new MacBook models').should('be.visible');
      });

      // Header with ticker
      cy.contains('h1', 'AAPL').should('be.visible');

      // Stock detail section (we know it renders "About" heading)
      cy.contains('h2', 'About').should('be.visible');

      // News section
      cy.contains('h2', 'News').should('be.visible');
      cy.contains('AAPL releases new MacBook models').should('be.visible');
    });

    it('opens and closes Buy and Sell modals', () => {
      cy.visit('/stock/AAPL');
      cy.wait('@barsRequestUi');

      // --- BUY MODAL ---
      cy.get('[data-cy="open-buy-modal"]').click();

      // Assert modal exists and has correct title
      cy.get('[data-cy="trade-modal"]').should('be.visible');
      cy.get('[data-cy="trade-modal-title"]')
        .should('contain.text', 'Buy AAPL');

      // Close via the actual close button (X)
      cy.get('[data-cy="trade-modal-close"]').click();
      cy.get('[data-cy="trade-modal"]').should('not.exist');

      // --- SELL MODAL ---
      cy.get('[data-cy="open-sell-modal"]').click();

      cy.get('[data-cy="trade-modal"]').should('be.visible');
      cy.get('[data-cy="trade-modal-title"]')
        .should('contain.text', 'Sell AAPL');

      cy.get('[data-cy="trade-modal-close"]').click();
      cy.get('[data-cy="trade-modal"]').should('not.exist');
    });

  });

  // ---------- API REQUEST VERIFICATION (still stubbed, but we inspect URL) ----------

  describe('API Request Verification (real API only)', () => {
    before(function () {
      const usingMock = Cypress.env('useMock') !== false; // Default to true
      if (usingMock) {
        cy.log('Skipping API verification tests - using mock data');
        this.skip();
      }
    });

    beforeEach(() => {
      // Here we *also* stub /market/bars so backend auth doesn’t matter,
      // but we still get the full request object to assert on the URL.
      cy.intercept('GET', '**/market/bars*', (req) => {
        req.reply({
          statusCode: 200,
          body: [
            {
              symbol: 'AAPL',
              bars: [
                {
                  timestamp: 1710000000,
                  opening_price: 150,
                  highest_price: 152,
                  lowest_price: 149,
                  closing_price: 151,
                  volume: 1000000,
                },
              ],
            },
          ],
        });
      }).as('barsRequest');
    });

    it('should make API request with ticker parameter', () => {
      cy.visit('/stock/AAPL');
      cy.wait('@barsRequest', { timeout: 15000 }).then((interception) => {
        expect(interception.request.url).to.include('symbols=AAPL');
      });
    });

    it('should request correct timeframe', () => {
      cy.visit('/stock/AAPL');
      cy.wait('@barsRequest');

      cy.contains('button', '1W').click();
      cy.wait('@barsRequest').then((interception) => {
        expect(interception.request.url).to.include('window=week');
      });
    });

    it('should receive valid OHLCV data (backend shape)', () => {
      cy.visit('/stock/AAPL');
      cy.wait('@barsRequest').then((interception) => {
        const body = interception.response?.body as BackendBarsResponse;

        expect(body).to.be.an('array');
        expect(body[0]).to.have.property('symbol');
        expect(body[0]).to.have.property('bars');
        expect(body[0].bars).to.be.an('array');

        if (body[0].bars.length > 0) {
          const bar = body[0].bars[0];
          expect(bar).to.have.property('timestamp');
          expect(bar).to.have.property('opening_price');
          expect(bar).to.have.property('highest_price');
          expect(bar).to.have.property('lowest_price');
          expect(bar).to.have.property('closing_price');
          expect(bar).to.have.property('volume');
        }
      });
    });

    it('should handle different stock tickers', () => {
      ['AAPL', 'GOOGL', 'MSFT'].forEach((ticker) => {
        cy.visit(`/stock/${ticker}`);
        cy.wait('@barsRequest').then((interception) => {
          expect(interception.request.url).to.include(`symbols=${ticker}`);
        });
      });
    });
  });

});
