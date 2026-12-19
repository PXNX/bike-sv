// drizzle.config.ts
// Bun loads .env files natively, so DATABASE_URL is already in process.env.
import { defineConfig } from 'drizzle-kit';

export default defineConfig({
	schema: './src/lib/server/schema.ts',
	out: './drizzle',
	dialect: 'postgresql',
	dbCredentials: {
		url: process.env.DATABASE_URL || 'postgresql://localhost:5432/bike'
	}
});
