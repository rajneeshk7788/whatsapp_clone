# Use node base
FROM node:18-alpine

WORKDIR /app

# Install dependencies
COPY package.json ./
RUN npm install

# Copy dashboard app resources
COPY . .

# Build Next.js project
RUN npm run build

# Expose port and start Next server
EXPOSE 3000
CMD ["npm", "start"]
