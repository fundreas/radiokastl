FROM alpine:3.21
RUN apk add --no-cache python3 dnsmasq openssl
WORKDIR /srv
COPY entrypoint.sh server.py index.html ./
RUN chmod +x entrypoint.sh
EXPOSE 53/udp 53/tcp 80 443
ENTRYPOINT ["./entrypoint.sh"]
