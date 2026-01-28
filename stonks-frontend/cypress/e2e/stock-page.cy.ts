/// <reference types="cypress" />

import {
  mockUser,
  mockWallets,
  makeMockBars,
  mockStockDetail,
  makeMockNews,
} from '../support/testMocks';

describe('Stock Page', () => {
  beforeEach(() => {
    // --- BYPASS AUTH ---
    cy.intercept('GET', '**/users/me', {
      statusCode: 200,
      body: mockUser,
    }).as('currentUser');

    cy.intercept('GET', '**/wallets', {
      statusCode: 200,
      body: mockWallets,
    }).as('wallets');

    // --- STUB MARKET BARS (used by getHistoricalOHLCV -> /market/bars) ---
    cy.intercept('GET', '**/market/bars*', (req) => {
      const url = new URL(req.url);
      const symbol = url.searchParams.get('symbols') ?? 'AAPL';
      req.reply({
        statusCode: 200,
        body: makeMockBars(symbol),
      });
    }).as('barsRequest');

    // --- STUB QUOTES (used by getCurrentData -> /market/quotes, mostly on polling) ---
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

    // --- STUB STOCK DETAIL (StockDetailSection) ---
    cy.intercept('GET', '**/market/detail*', (req) => {
      const url = new URL(req.url);
      const symbol = url.searchParams.get('symbol') ?? 'AAPL';

      req.reply({
        statusCode: 200,
        body: { ...mockStockDetail, symbol },
      });
    }).as('stockDetail');

    // --- STUB STOCK NEWS (StockNewsFeed) ---
    cy.intercept('GET', '**/market/news*', (req) => {
      const url = new URL(req.url);
      const symbol = url.searchParams.get('symbol') ?? 'AAPL';

      req.reply({
        statusCode: 200,
        body: makeMockNews(symbol),
      });
    }).as('stockNews');

    // --- NOW VISIT THE PAGE ---
    cy.visit('/stock/AAPL');

    // Ensure chart has loaded at least once
    cy.wait('@barsRequest');
    cy.get('.recharts-wrapper', { timeout: 15000 }).should('be.visible');
  });

  describe('Page Layout', () => {
    it('should display ticker and buttons', () => {
      cy.get('h1').should('contain', 'AAPL');
      cy.contains('button', 'Buy').should('be.visible');
      cy.contains('button', 'Sell').should('be.visible');
    });

    it('should display chart after loading', () => {
      cy.get('.recharts-wrapper').should('be.visible');
    });
  });

  describe('Price Display', () => {
    it('should show loading then price', () => {
      // After initial load, currentPrice should be set from last bar / quote
      cy.get('span').contains('$').should('be.visible');
    });

    it('should format price correctly', () => {
      cy.get('span')
        .contains('$')
        .invoke('text')
        .should('match', /\$\d+\.\d{2}/);
    });
  });

  describe('Chart Controls', () => {
    it('should display all timeframe buttons (no Live)', () => {
      cy.contains('button', '1D').should('be.visible');
      cy.contains('button', '1W').should('be.visible');
      cy.contains('button', '1M').should('be.visible');
      cy.contains('button', '1Y').should('be.visible');
    });

    it('should have 1D selected by default', () => {
      cy.contains('button', '1D').should('have.class', 'bg-blue-600');
    });

    it('should switch timeframes', () => {
      cy.contains('button', '1W').click();
      cy.wait('@barsRequest');

      cy.contains('button', '1W').should('have.class', 'bg-blue-600');
      cy.contains('button', '1D').should('not.have.class', 'bg-blue-600');
      cy.get('.recharts-wrapper').should('be.visible');
    });

    it('should update chart on timeframe change', () => {
      cy.get('.recharts-wrapper').should('be.visible');

      cy.contains('button', '1M').click();
      cy.wait('@barsRequest');

      cy.get('.recharts-wrapper').should('be.visible');
    });
  });

  describe('Multiple Stocks', () => {
    it('should work for different tickers', () => {
      ['GOOGL', 'MSFT'].forEach((ticker) => {
        cy.visit(`/stock/${ticker}`);
        cy.wait('@barsRequest');
        cy.get('h1').should('contain', ticker);
        cy.get('.recharts-wrapper', { timeout: 15000 }).should('be.visible');
        cy.wait(500);
      });
    });
  });
});
