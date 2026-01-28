/// <reference types="cypress" />

import { mockUser, dashboardWallets, makeMockNews, makeMockBars, mockStockDetail } from '../support/testMocks';

beforeEach(() => {
  // --- BYPASS AUTH / USER ---
  cy.intercept('GET', '**/users/me', {
    statusCode: 200,
    body: mockUser,
  }).as('currentUser');

  // --- WALLET / PORTFOLIO DATA FOR NAVBAR + DASHBOARD ---
  cy.intercept('GET', '**/wallets', {
    statusCode: 200,
    body: dashboardWallets,
  }).as('wallets');

  // --- CHART DATA (reusing your real makeMockBars helper) ---
  cy.intercept('GET', '**/market/bars*', (req) => {
    const url = new URL(req.url);
    const symbol = url.searchParams.get('symbols') ?? 'AAPL';

    req.reply({
      statusCode: 200,
      body: makeMockBars(symbol), // ← use shared helper
    });
  }).as('barsRequestDashboard');

  // --- QUOTES (simple static stub is fine here) ---
  cy.intercept('GET', '**/market/quotes*', {
    statusCode: 200,
    body: [
      {
        symbol: 'AAPL',
        price: 152.34,
        timestamp: 1710000600,
      },
    ],
  }).as('quoteRequestDashboard');

  // --- Stock Detail Section (use shared mockStockDetail) ---
  cy.intercept('GET', '**/market/detail*', (req) => {
    const url = new URL(req.url);
    const symbol = url.searchParams.get('symbol') ?? 'AAPL';

    req.reply({
      statusCode: 200,
      body: {
        ...mockStockDetail,
        symbol, // overwrite symbol
      },
    });
  }).as('stockDetailDashboard');

  // --- News Feed (use shared makeMockNews) ---
  cy.intercept('GET', '**/market/news*', (req) => {
    const url = new URL(req.url);
    const symbol = url.searchParams.get('symbol') ?? 'AAPL';

    req.reply({
      statusCode: 200,
      body: makeMockNews(symbol), // ← use your factory
    });
  }).as('stockNewsDashboard');

  // --- Portfolio Performance Stub ---
  cy.intercept('GET', '**/performance*', {
    statusCode: 200,
    body: {
      time: [1710000000, 1710000600, 1710001200],
      value: [100000, 101500, 102300],
    },
  }).as('portfolioPerformance');

  cy.visit('/dashboard');
  cy.wait('@currentUser');
  cy.wait('@wallets');
});

  describe('Checks the navbar layout and toggle buttons', () => {
    it('should display navbar buttons, close icon, and portfolios initially.', () => {
      cy.get('[data-cy="navbar"]').within(() => {
        // Toggle navbar button should be visible
        cy.get('[data-cy="navbar-toggle"]')
          .should('be.visible')
          .should('not.be.disabled')
          .within(() => {
            // Should show the close icon initially.
            cy.get('[data-cy="close-icon"]').should('be.visible').should('not.be.disabled');
            cy.get('[data-cy="open-icon"]').should('not.exist');
          });
      });

      // should also show all of the nav buttons
      cy.contains('span', 'Account').should('be.visible').should('not.be.disabled');
      cy.contains('span', 'Portfolios').should('be.visible').should('not.be.disabled');
      cy.contains('span', 'Buy/Sell').should('be.visible').should('not.be.disabled');
    //   cy.contains('span', mockUser.username).should('be.visible').should('not.be.disabled');

      // Portfolios should be expanded initially on dashboard.
      cy.get('[data-cy="portfolio-item"]').should('have.length.at.least', 1);
    });

    it('should hide portfolios on portfolio click and show portfolios on second portfolio click.', () => {
      // Click the portfolios button to collapse it.
      cy.contains('span', 'Portfolios').click();

      // Now the portfolios should not be visible.
      // Note: We use .should('not.be.visible') because the elements still exist in the DOM but are hidden via CSS opacity/height
      cy.get('[data-cy="portfolio-item"]').should('not.be.visible');

      // Click the portfolios button to expand it.
      cy.contains('span', 'Portfolios').click();

      // Now the portfolios should be visible.
      cy.get('[data-cy="portfolio-item"]').should('have.length.at.least', 1);
      cy.contains('span', 'Wallet 1').should('be.visible').should('not.be.disabled');
      cy.contains('span', 'Wallet 2').should('be.visible').should('not.be.disabled');
    });

    it('should show open icon and hide all navbar buttons on toggle.', () => {
      // Click the toggle button to close the navbar
      cy.get('[data-cy="navbar-toggle"]')
        .should('be.visible')
        .should('not.be.disabled')
        .click()
        .within(() => {
          // Should show the open icon now.
          cy.get('[data-cy="open-icon"]').should('be.visible').should('not.be.disabled');
          cy.get('[data-cy="close-icon"]').should('not.exist');
        });

      // Navbar buttons should not be visible now.
      cy.contains('span', 'Account').should('not.exist');
      cy.contains('span', 'Portfolios').should('not.exist');
      cy.contains('span', 'Buy/Sell').should('not.exist');
    //   cy.contains('span', mockUser.username).should('not.exist');
    });

    it('should show close icon and show all navbar buttons on double toggle.', () => {
      // First, close the navbar
      cy.get('[data-cy="navbar-toggle"]')
        .should('be.visible')
        .should('not.be.disabled')
        .click()
        .within(() => {
          cy.get('[data-cy="open-icon"]').should('be.visible').should('not.be.disabled');
          cy.get('[data-cy="close-icon"]').should('not.exist');
        });

      // Now, click the toggle button to open the navbar
      cy.get('[data-cy="navbar-toggle"]')
        .should('be.visible')
        .should('not.be.disabled')
        .click()
        .within(() => {
          cy.get('[data-cy="close-icon"]').should('be.visible').should('not.be.disabled');
          cy.get('[data-cy="open-icon"]').should('not.exist');
        });

      // Navbar buttons should be visible now.
      cy.contains('span', 'Account').should('be.visible').should('not.be.disabled');
      cy.contains('span', 'Portfolios').should('be.visible').should('not.be.disabled');
      cy.contains('span', 'Buy/Sell').should('be.visible').should('not.be.disabled');
    //   cy.contains('span', mockUser.username).should('be.visible').should('not.be.disabled');
    });
  });

  describe('Portfolio Overview Content', () => {
    it('should display active portfolio name and fields', () => {
      // Portfolios dropdown is already open on dashboard load

      // Look for darkened active portfolio item (also assert there is only one)
      cy.get('[data-cy="portfolio-item"]')
        .get('button')
        .filter('.active')
        .should('have.length', 1)
        .first()
        .invoke('text')
        .then((activePortfolioName) => {
          // Check that the active portfolio name is displayed in the overview
          cy.get('[data-cy="portfolio-overview"]').within(() => {
            cy.contains('p', activePortfolioName.trim()).should('be.visible');
          });
        });

      // Check for fields
      cy.get('[data-cy="portfolio-overview"]').within(() => {
        cy.get('p')
          .filter((_, el) => /^\$\d{1,3}(,\d{3})*(\.\d+)?$/.test(el.textContent ?? ''))
          .should('have.length', 2)
          .should('be.visible');

        cy.contains('Available Balance').should('be.visible');
        cy.get('[data-cy="delete-portfolio-button"]').should('be.visible').should('not.be.disabled');
        cy.get('[data-cy="rename-portfolio-button"]').should('be.visible').should('not.be.disabled');

        cy.contains<HTMLElement>(/^[+-]\d+(\.\d+)?%$/)
          .should('be.visible')
          .then(($el: JQuery<HTMLElement>) => {
            const text = $el.text();

            if (text.startsWith('-')) {
              cy.wrap($el).should('have.class', 'text-red-500');
            } else if (text.startsWith('+')) {
              cy.wrap($el).should('have.class', 'text-green-500');
            }
          });
      });
    });

    it('should change displayed portfolio on portfolio item click', () => {
      // Portfolios dropdown is already open

      cy.get('[data-cy="portfolio-item"]')
        .find('button')
        .not('.active')
        .first()
        .click()
        .invoke('text')
        .then((selectedPortfolioName) => {
          cy.get('[data-cy="portfolio-overview"]').within(() => {
            cy.contains('p', selectedPortfolioName.trim()).should('be.visible');
          });
        });
    });

    it('should display rename modal on rename button click', () => {
      cy.get('[data-cy="portfolio-overview"]').within(() => {
        cy.get('[data-cy="rename-portfolio-button"]').click();
      });

      cy.get('[data-cy="rename-modal-overlay"]').should('be.visible');
      cy.get('[data-cy="rename-modal"]').should('be.visible');
      cy.get('[data-cy="rename-modal-title"]').should('have.text', 'Rename');
      cy.get('[data-cy="portfolio-rename-input"]').should('be.visible').should('not.be.disabled');
      cy.get('[data-cy="rename-cancel"]').should('be.visible').should('not.be.disabled');
      cy.get('[data-cy="rename-submit"]').should('be.visible').should('not.be.disabled');
    });

    it('should hide rename modal on cancel click and on x click', () => {
      cy.get('[data-cy="portfolio-overview"]').within(() => {
        cy.get('[data-cy="rename-portfolio-button"]').click();
      });

      cy.get('[data-cy="rename-cancel"]').click();
      cy.get('[data-cy="rename-modal-overlay"]').should('not.exist');
      cy.get('[data-cy="rename-modal"]').should('not.exist');

      cy.get('[data-cy="portfolio-overview"]').within(() => {
        cy.get('[data-cy="rename-portfolio-button"]').click();
      });

      cy.get('[data-cy="rename-modal-close"]').click();
      cy.get('[data-cy="rename-modal-overlay"]').should('not.exist');
      cy.get('[data-cy="rename-modal"]').should('not.exist');
    });

    // it('should show new name in both overview and navbar after renaming portfolio', () => {
    //   cy.contains('span', 'Portfolios').click();

    //   cy.get('[data-cy="portfolio-item"]')
    //     .get('button')
    //     .filter('.active')
    //     .should('have.length', 1)
    //     .first()
    //     .invoke('text')
    //     .then((activePortfolioName) => {
    //       cy.get('[data-cy="portfolio-overview"]').within(() => {
    //         cy.get('[data-cy="rename-portfolio-button"]').click();
    //       });

    //       const newPortfolioName = 'Renamed Portfolio';

    //       cy.get('[data-cy="portfolio-rename-input"]').clear().type(newPortfolioName);
    //       cy.get('[data-cy="rename-submit"]').click();

    //       cy.get('[data-cy="rename-modal-overlay"]').should('not.exist');
    //       cy.get('[data-cy="rename-modal"]').should('not.exist');

    //       cy.get('[data-cy="portfolio-overview"]').within(() => {
    //         cy.contains('p', newPortfolioName).should('be.visible');
    //       });

    //       cy.get('[data-cy="navbar"]').within(() => {
    //         cy.contains('span', newPortfolioName).should('be.visible');
    //         cy.contains('span', activePortfolioName.trim()).should('not.exist');
    //       });
    //     });
    // });

  });

  describe('Portfolio Holdings Content', () => {
    it('should display correct panel layout', () => {
      cy.get('[data-cy="stock-holdings"]').should('be.visible').contains('p', 'Stock Holdings');

      cy.get('[data-cy="stock-holdings-table"]').should('be.visible').contains('p', 'Ticker');
      cy.get('[data-cy="stock-holdings-table"]').should('be.visible').contains('p', 'Quantity');
      cy.get('[data-cy="stock-holdings-table"]').should('be.visible').contains('p', 'Value');
      cy.get('[data-cy="stock-holdings-table"]').should('be.visible').contains('p', 'Market Cap');
      cy.get('[data-cy="stock-holdings-table"]').should('be.visible').contains('p', 'Change');
      cy.get('[data-cy="stock-holdings-table"]').should('be.visible').contains('p', 'Allocation');
      cy.get('th').last().should('be.empty');

      // Portfolios dropdown is already open
      cy.get('[data-cy="stock-holdings-table"]').get('tbody').should('be.visible');
    });

    it('should display correct stock holdings layout for each stock holding', () => {
            // Portfolios dropdown is already open
            // Check for an active portfolio
            cy.get('[data-cy="portfolio-item"]').get('button').filter('.active').then(($items) => {
                if ($items.length === 1) {
                    // Check that the body is not empty.
                    cy.get('[data-cy="stock-holdings-table"]').get('tbody').should('be.visible').should('not.be.empty');
                    // For each holding in the body.
                    cy.get('[data-cy="stock-holdings-table"]')
                    .find('tbody tr') // ✅ use find(), not get()
                    .each(($trow) => {
                        cy.wrap($trow).within(() => {
                        cy.get('td').eq(0).should('not.be.empty'); // Ticker
                        cy.get('td').eq(1).invoke('text').should('match', /^\d+$/);// Quantity
                        cy.get('td').eq(2).invoke('text').should('match', /^\$\d{1,3}(,\d{3})*(\.\d+)?$/); // Value
                        cy.get('td').eq(3).invoke('text').should('match', /^(—|\$\d+(\.\d{2})?[TMB]?)$/);  // Market Cap
                        // Change
                        cy.get('td').eq(4).find<HTMLElement>('p').then(($el: JQuery<HTMLElement>) => {
                        const raw = $el.text();
                        const text = raw.trim();   // <-- trim whitespace

                        // Allow optional +/-, digits, optional decimal, then %.
                        const res = /^[+-]?\d+(\.\d+)?%$/.test(text);

                        if (!res) {
                            throw new Error(`Incorrect format for holding change: "${raw}"`);
                        }

                        if (text.startsWith('-')) {
                            // Negative → should be red
                            cy.wrap($el).should('have.class', 'text-red-500');
                        } else if (text.startsWith('+')) {
                            // Positive → should be green
                            cy.wrap($el).should('have.class', 'text-green-500');
                        }
                        });

                        
                        cy.get('td').eq(5).invoke('text').should('match', /^\d+(\.\d+)?%$/); // Allocation

                        // Buttons: both Buy and Sell should exist and not be disabled
                        cy.get('td').eq(6).find('button').contains('Buy').should('not.be.disabled');
                        cy.get('td').eq(6).find('button').contains('Sell').should('not.be.disabled');
                        });
                    });

                } else if ($items.length === 0) {
                    // Check that the body is empty.
                    cy.get('[data-cy="stock-holdings-table"]').get('tbody').should('be.visible').should('be.empty');
                } else if ($items.length > 1) {
                    throw new Error('Too many active items!');
                }
            })
        });

        it('should change stock holdings on a different portfolio clicked', () => {
            // Portfolios dropdown is already open
            // Check for an active portfolio
            cy.get('[data-cy="portfolio-item"]')
            .find('button.active')          // find the active button directly
            .should('have.length', 1)       // ensure only one is active
            .first()
            .then(($btn) => {
                const activePortfolioId = $btn
                .closest('[data-cy="portfolio-item"]')  // find the parent div
                .data('key');                           // read the data-key attribute
                
                // Check that the table has the holdings of the active portfolio.
                cy.get('[data-cy="stock-holdings-table"]')
                .find('tbody tr') // ✅ use find(), not get()
                .each(($trow) => {
                    cy.wrap($trow).should('have.attr', 'data-cy', activePortfolioId);
                });
            });

            // Click on a non-active portfolio
            cy.get('[data-cy="portfolio-item"]').find('button').not('.active').first().click().then(($btn) => {
                const newPortfolioId = $btn
                .closest('[data-cy="portfolio-item"]')  // find the parent div
                .data('key');

                // Check that the table has the holdings of the new portfolio and not old portfolio.
                cy.get('[data-cy="stock-holdings-table"]')
                .find('tbody tr') // ✅ use find(), not get()
                .each(($trow) => {
                    cy.wrap($trow).should('have.attr', 'data-cy', newPortfolioId);
                });
            });

        });

        it('should display the correct buy modal for the selected stock on buy click', () => {
            // For each row
            cy.get('[data-cy="stock-holdings-table"]')
            .find('tbody tr') 
            .each(($trow) => {
                cy.wrap($trow).find('td').eq(0).find('p').invoke('text').then((ticker: string) => {
                    // Click the buy button
                    cy.wrap($trow).find('td').eq(6).contains('button', 'Buy').click();
                    cy.get('[data-cy="trade-modal-overlay"]').should('be.visible');
                    cy.get('[data-cy="trade-modal"]').should('be.visible').contains('Buy ' + ticker);
                    // Click cancel button.
                    cy.get('[data-cy="trade-modal"]')
                    .should('be.visible')
                    .contains('button', 'Cancel')
                    .should('not.be.disabled')
                    .should('be.visible')
                    .click();

                    // Ensure no visbility
                    cy.get('[data-cy="trade-modal-overlay"]').should('not.exist');
                    cy.get('[data-cy="trade-modal"]').should('not.exist');

                    // Click the buy button again
                    cy.wrap($trow).find('td').eq(6).contains('button', 'Buy').click();
                    cy.get('[data-cy="trade-modal-overlay"]').should('be.visible');
                    cy.get('[data-cy="trade-modal"]').should('be.visible').contains('Buy ' + ticker);

                    // Click the x button
                    cy.get('[data-cy="trade-modal-close"]').click();

                    // Ensure no visbility
                    cy.get('[data-cy="trade-modal-overlay"]').should('not.exist');
                    cy.get('[data-cy="trade-modal"]').should('not.exist');
                });
            });
        });

        it('should display the correct sell modal for the selected stock on sell click', () => {
            // For each row
            cy.get('[data-cy="stock-holdings-table"]')
            .find('tbody tr') 
            .each(($trow) => {
                cy.wrap($trow).find('td').eq(0).find('p').invoke('text').then((ticker: string) => {
                    // Click the sell button;
                    cy.wrap($trow).find('td').eq(6).contains('button', 'Sell').click();
                    cy.get('[data-cy="trade-modal-overlay"]').should('be.visible');
                    cy.get('[data-cy="trade-modal"]').should('be.visible').contains('Sell ' + ticker);

                    // Click cancel button.
                    cy.get('[data-cy="trade-modal"]')
                    .should('be.visible')
                    .contains('button', 'Cancel')
                    .should('not.be.disabled')
                    .should('be.visible')
                    .click();

                    // Ensure no visbility
                    cy.get('[data-cy="trade-modal-overlay"]').should('not.exist');
                    cy.get('[data-cy="trade-modal"]').should('not.exist');

                    // Click the sell button again.
                    cy.wrap($trow).find('td').eq(6).contains('button', 'Sell').click();
                    cy.get('[data-cy="trade-modal-overlay"]').should('be.visible');
                    cy.get('[data-cy="trade-modal"]').should('be.visible').contains('Sell ' + ticker);

                    // Click the x button
                    cy.get('[data-cy="trade-modal-close"]').click();

                    // Ensure no visbility
                    cy.get('[data-cy="trade-modal-overlay"]').should('not.exist');
                    cy.get('[data-cy="trade-modal"]').should('not.exist');
                });
            });
        });
    });

