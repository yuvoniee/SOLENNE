import { createApp } from './app.js';
import { config } from './config.js';
import { MemoryStore } from './store/memory.js';
import { createMongoStore } from './store/mongo.js';

const store = config.mongoUri ? await createMongoStore(config.mongoUri) : new MemoryStore();
console.log(config.mongoUri ? 'Using MongoDB' : 'MONGODB_URI not set: using in-memory store (data is lost on restart)');
createApp(store).listen(config.port, () => console.log(`Solenne API on :${config.port}`));
