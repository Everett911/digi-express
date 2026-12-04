-- Enable pgvector (added by hand: Prisma doesn't add extensions)
CREATE EXTENSION IF NOT EXISTS vector;

-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "embedding" vector(1536);

-- HNSW index for cosine distance (added by hand: Prisma can't describe it)
CREATE INDEX "Product_embedding_hnsw_idx" ON "Product" USING hnsw ("embedding" vector_cosine_ops);