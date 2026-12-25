# MultiDairy V2.1 · built-in sign-in

No Google OAuth, SMS, SMTP or Supabase Auth credentials are needed. The app still needs PostgreSQL. Email addresses are login names only. No email or phone ownership is verified. Independently verify identity before adding staff or linking a member to any existing ledger.

## Existing site

1. Back up your database and existing cPanel ZIP. Rotate any previously exposed database password and update DATABASE_URL privately. Use a TLS-protected PostgreSQL connection for the md schema owner. Leave md outside exposed API schemas.
2. Run upgrade-existing.sql in Supabase SQL Editor. It checks for V1/V2 and creates missing features, including V2 plan pricing on V1. Do not run schema.sql or demo.sql on an existing installation. For a brand new empty PostgreSQL cluster only, install schema.sql instead.
3. Replace the existing app in cPanel using the V2.1 ZIP, Node 24, npm, production mode, npm run build and npm start. Keep DATABASE_URL secret. No NEXT_PUBLIC_SUPABASE variables are required. Leave NEXT_PUBLIC_DEMO unset. Use HTTPS.
4. Open https://multidairy.ek2.in/admin in a signed-out window and choose First admin setup. Run first-admin.sql in the private SQL Editor. Copy the single returned private_setup_code into the form. Choose an unused email ID and your own unique 12–128 character password. Confirm the password and click Create Super Admin. Never share your code, password or screenshots of the SQL results. The setup code expires in 15 minutes and can be regenerated before setup. No default password is stored in the ZIP.
5. Sign in from /admin using that ID and password next time. If first-admin.sql returns no rows, an admin already exists. Do not create another profile. For an existing V2 admin or a forgotten admin password, open recover-admin.sql privately, replace YOUR_ADMIN_EMAIL with the exact existing admin email, and run it. Use the result at /login → Use reset code with the admin email and a new password. Then visit /admin. This requires database owner access. Admin accounts without an email need the database owner to verify identity and set a unique email on the existing md.profiles row first.

## Dairy owner, staff and customer

Use /login → Create account for a new email ID. V2 users with an email profile keep their existing UID, memberships and records. Their old third-party passwords are not imported. They must use Need help? once. A phone-only legacy profile needs a verified email ID assigned privately by the database owner. Do not create a duplicate account to access old records.

1. On /login select Need help? and enter the registered email ID, name and dairy. No secret belongs in a ticket.
2. The admin sees Login help under /admin. Verify identity in person or using an independently known contact. Never trust an address or number supplied in the request alone. Decline unverifiable requests.
3. Choose Review reset and confirm verification. Give the single-use code privately to that verified person. It expires in 15 minutes. No email or WhatsApp message is automatically sent.
4. The user opens /login → Use reset code and enters their email ID, code and new password. Prior sessions are revoked. Existing sessions otherwise expire after 12 hours.

Before launch, test separate accounts on your domain, configure hosting request limits, protect database access and monitor failed logins. This version uses the production server for login help. The development-only demo selector does not send real login tickets.
