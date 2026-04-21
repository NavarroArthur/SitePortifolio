FROM nginx:alpine

# Remove config padrão
RUN rm /etc/nginx/conf.d/default.conf

# Config customizada
COPY nginx/nginx.conf /etc/nginx/conf.d/portfolio.conf

# Arquivos estáticos do frontend
COPY frontend /usr/share/nginx/html

EXPOSE 80
