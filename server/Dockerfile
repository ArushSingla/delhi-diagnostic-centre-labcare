FROM node:22-alpine AS base
WORKDIR /app

# Install OpenSSL for Prisma ORM
RUN apk add --no-cache openssl

# Dependencies
COPY package*.json ./
COPY prisma ./prisma/
RUN npm ci

# Source files
COPY . .
RUN npx prisma generate

# Create upload directories
RUN mkdir -p uploads/reports uploads/prescriptions

EXPOSE 4000
CMD ["npm", "start"]
