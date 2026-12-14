Color skin red,black,white, a grey assent

Services car detailing

Online payments

Subscriptions 

Packages

Google Auth 


@officialpolapimp_customs instagram


I have provided two folders
client -> (nextjs + vercel)
server -> (google auth, vercel, mogoosedb, expressjs, nodejs)

## Try it without any keys

Uses a temporary database, a demo login and simulated payments. Run each part in its own terminal:

    cd server && npm install && npm run demo
    cd client && npm install && npm run dev

Open http://localhost:3000. The demo customer can also open the workshop page at /admin.
The first demo run may download a MongoDB test database.

## Change prices, packages, hours and location

Edit `server/src/catalog.js`. Everything in it is example data. When the real details are in,
set `isExample` to `false` to remove the "Example prices" notice.

## Go live

1. Create accounts: MongoDB Atlas, Paystack (South African business) and a Google OAuth client ID.
2. Deploy `server` as a Vercel project with the variables from `server/.env.example`.
3. Deploy `client` as a second Vercel project with `API_URL` set to the server's address, then set
   the server's `CLIENT_URL` to the website's address and redeploy the server.
4. In Google Cloud, add the website's address under "Authorised JavaScript origins".
5. In Paystack, set the webhook to `https://<server-address>/api/payments/webhook`.
6. Test one booking and one membership with Paystack test keys before switching to live keys.

Server tests: `cd server && npm test`

## Sample data

    cd server
    npm run seed              # add sample customers, bookings and memberships
    npm run seed -- --clear   # remove them

This uses the database in `server/.env`. Only sample records are changed, but sample bookings
do take up time slots, so clear them before opening to customers.
