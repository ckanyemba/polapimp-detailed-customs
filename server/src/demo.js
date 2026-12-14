// Runs the API with a temporary database, a demo login and simulated payments. No keys needed.
import { MongoMemoryServer } from 'mongodb-memory-server';

const mongo = await MongoMemoryServer.create();
process.env.DEMO = '1';
process.env.MONGODB_URI = mongo.getUri('polapimp');
process.env.JWT_SECRET = 'demo-only-secret';
console.log('DEMO MODE: data is wiped when this stops, and no real payments are taken.');
await import('./index.js');
