# MultiDairy V2

Read ADMIN-SETUP.md for first login and installation. V2.1 uses built-in login.

Use Node 24. Run npm ci, npm test and npm run build. The test suite defaults to disposable embedded PostgreSQL. EMPTY_TEST_DATABASE must only point to a fresh isolated PostgreSQL cluster because tests install schema and generate fixtures.

For local sample data use npm run demo on http://127.0.0.1:3000. This trusted local development mode has a role selector and resets on process restart. Never use it with real records or on public hosting. Production uses npm start with DATABASE_URL supplied by the host.

The production owner contacts the admin through an in-app request. Subscription payments have their own history. They do not change dairy drawer cash. Prices on that screen are whole rupees. Retail accounting uses paise. Enter opening cash each day. Cash closings and approved invoices are final. Use ledger adjustments for corrections. Reporting uses India time.
