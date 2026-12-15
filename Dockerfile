# Site statique servi par le httpd de BusyBox (~5 Mo, aucune dépendance).
FROM busybox:1.37

COPY index.html /www/
COPY css/ /www/css/
COPY js/  /www/js/

ENV PORT=8080
USER nobody
EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=3s CMD wget -q --spider "http://127.0.0.1:${PORT}/" || exit 1

CMD ["sh", "-c", "exec httpd -f -v -p \"0.0.0.0:${PORT}\" -h /www"]
