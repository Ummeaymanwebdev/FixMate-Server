# FixMate – Server

FixMate Server is the backend REST API for the FixMate home appliance and device repair booking platform. It handles authentication verification, service management, booking workflows, user management, image uploads, and payment processing.

## Features

- RESTful API built with Express.js
- MongoDB database integration
- JWT-based API authentication
- Role-based authorization
- Service creation and approval management
- Repair booking management
- Technician booking status updates
- Stripe payment integration
- ImgBB image upload integration
- Seed script for demo data
- API health check endpoint

## Technology Stack

- Node.js
- Express.js
- MongoDB
- JSON Web Token (JWT)
- Stripe
- ImgBB
- dotenv

## Live link: https://fix-mate-client-one.vercel.app

## Server https://fixmate-server-yxi5.onrender.com
 
## Installation

Clone the repository:

```bash
git clone https://github.com/Ummeaymanwebdev/FixMate-Server.git
```

Navigate to the project directory:

```bash
cd FixMate-Server
```

Install dependencies:

```bash
npm install
```

Create a `.env` file in the project root.

Configure the environment variables:

```env
PORT=5000
CLIENT_URL=http://localhost:3000
MONGODB_URI=your_mongodb_connection_string
DB_NAME=fixmate
JWT_SECRET=your_shared_jwt_secret
STRIPE_SECRET_KEY=your_stripe_secret_key
STRIPE_WEBHOOK_SECRET=your_stripe_webhook_secret
IMGBB_API_KEY=your_imgbb_api_key
SEED_CLIENT_URL=http://localhost:3000
```

**Important:**
- Use the same `DB_NAME` as the client.
- Use the same `JWT_SECRET` as the client.
- Configure valid Stripe and ImgBB credentials.

## Run the Server

Start in development mode:

```bash
npm run dev
```

Start in production mode:

```bash
npm start
```

The API runs at:

http://localhost:5000

## Health Check

```http
GET /api/health
```

Expected response:

```json
{
  "ok": true,
  "service": "FixMate API"
}
```

## Seed Demo Data

```bash
npm run seed
```

## Related Repository

[FixMate Client](https://github.com/Ummeaymanwebdev/FixMate-Client)

## Environment Variables

See `.env.example` for the required configuration.

## License

This project was developed for educational purposes.
