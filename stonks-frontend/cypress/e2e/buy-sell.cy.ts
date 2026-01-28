/// <reference types="cypress" />

import { mockUser, mockWallets, makeMockBars, mockStockDetail, makeMockNews } from '../support/testMocks';

describe('Buy/Sell Page', () => {
  beforeEach(() => {
    // --- BYPASS AUTH EVERYWHERE ---
    cy.intercept('GET', '**/users/me', {
      statusCode: 200,
      body: mockUser,
    }).as('currentUser');

    cy.intercept('GET', '**/wallets', {
      statusCode: 200,
      body: mockWallets,
    }).as('wallets');

    // Stock page: historical bars
    cy.intercept('GET', '**/market/bars*', (req) => {
      const url = new URL(req.url);
      const symbol = url.searchParams.get('symbols') ?? 'AAPL';
      req.reply({
        statusCode: 200,
        body: makeMockBars(symbol),
      });
    }).as('barsRequestFromBuySell');

    // Stock page: live quote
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
    }).as('quoteRequestFromBuySell');

        // 🔹 Stock detail panel
    cy.intercept('GET', '**/market/detail*', (req) => {
      const url = new URL(req.url);
      const symbol = url.searchParams.get('symbol') ?? 'AAPL';

      req.reply({
        statusCode: 200,
        body: { ...mockStockDetail, symbol },
      });
    }).as('stockDetailFromBuySell');

    // 🔹 Stock news strip
    cy.intercept('GET', '**/market/news*', (req) => {
      const url = new URL(req.url);
      const symbol = url.searchParams.get('symbol') ?? 'AAPL';

      req.reply({
        statusCode: 200,
        body: makeMockNews(symbol),
      });
    }).as('stockNewsFromBuySell');

    cy.visit('/buy-sell');
  });

  describe('Page Rendering', () => {
    it('should display page title and search', () => {
      cy.contains('h1', 'Buy/Sell Stocks').should('be.visible');
      cy.get('input[placeholder="Search stocks..."]').should('be.visible');
    });

    it('should display stock list', () => {
      // At least some stocks from AVAILABLE_STOCKS
      cy.get('a').should('have.length.at.least', 10);
      cy.contains('AAPL').should('be.visible');
      cy.contains('Apple Inc.').should('be.visible');
    });
  });

  describe('Search Functionality', () => {
    it('should filter by ticker symbol', () => {
      cy.get('input[placeholder="Search stocks..."]').type('AAPL');
      cy.contains('AAPL').should('be.visible');
      cy.contains('GOOGL').should('not.exist');
    });

    it('should filter by company name', () => {
      cy.get('input[placeholder="Search stocks..."]').type('Microsoft');
      cy.contains('MSFT').should('be.visible');
      cy.contains('AAPL').should('not.exist');
    });

    it('should be case-insensitive', () => {
      cy.get('input[placeholder="Search stocks..."]').type('tesla');
      cy.contains('TSLA').should('be.visible');
    });

    it('should show no results for invalid search', () => {
      cy.get('input[placeholder="Search stocks..."]').type('INVALIDTICKER');
      // assuming only the stock cards are <a> tags on this page
      cy.get('a').should('have.length', 0);
    });

    it('should clear search', () => {
      cy.get('input[placeholder="Search stocks..."]').type('AAPL').clear();
      cy.get('a').should('have.length.at.least', 10);
    });
  });

  describe('Navigation', () => {
    it('should navigate to stock page', () => {
      cy.contains('AAPL').click();
      cy.url().should('include', '/stock/AAPL');

      // stock page will request bars once it mounts
      cy.wait('@barsRequestFromBuySell');
      cy.get('h1').should('contain', 'AAPL');
    });

    it('should navigate between stocks', () => {
      cy.contains('GOOGL').click();
      cy.url().should('include', '/stock/GOOGL');
      cy.wait('@barsRequestFromBuySell');

      cy.go('back');

      cy.contains('TSLA').click();
      cy.url().should('include', '/stock/TSLA');
      cy.wait('@barsRequestFromBuySell');
    });
  });
});
