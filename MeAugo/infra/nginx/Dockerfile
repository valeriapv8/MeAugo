FROM nginx:1.28-alpine AS proxy
ENV NGINX_ENVSUBST_FILTER=^MEAUGO_
COPY infra/nginx/proxy.conf.template /etc/nginx/templates/default.conf.template
COPY infra/nginx/proxy-headers.conf /etc/nginx/snippets/proxy-headers.conf
COPY infra/nginx/proxy-api-media.conf /etc/nginx/snippets/proxy-api-media.conf

FROM nginx:1.28-alpine AS balancer
COPY infra/nginx/balancer.conf /etc/nginx/conf.d/default.conf
