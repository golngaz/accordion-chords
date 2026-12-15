# Site statique servi par le httpd de BusyBox (~5 Mo, aucune dépendance).
FROM busybox:1.37

COPY index.html /www/
COPY css/ /www/css/
COPY js/  /www/js/

USER nobody
EXPOSE 80

HEALTHCHECK --interval=30s --timeout=3s CMD wget -q --spider http://127.0.0.1/ || exit 1

CMD ["httpd", "-f", "-v", "-p", "80", "-h", "/www"]
