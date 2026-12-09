FROM node:22-slim

# Maak de map app in de container en ga er in
WORKDIR /app

# Kopieer package.json naar app
COPY package.json .

# Installeer Express en PostgreSQL-driver
RUN npm install --omit=dev

# Kopieer app.js naar app
COPY app.js index.html index.css ./

# Werk op poort 5000
EXPOSE 5000

# Dit is het startcommando dat gebeurt zodra de container aan is
CMD ["node", "app.js"]