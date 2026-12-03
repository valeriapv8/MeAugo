FROM docker:29-cli AS dockercli

FROM ubuntu:24.04 AS descarga
ARG TARGETARCH
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /descarga
RUN set -eu; \
    case "$TARGETARCH" in \
      amd64) arquitectura=x64; suma=70920811a4f8ad4328818682bca5c6469c1c942fab52448868071d0063816613 ;; \
      arm64) arquitectura=arm64; suma=9b1dc70626422526e3c94767cf024896beb15da5342a3f4819bf2feac13e0393 ;; \
      *) exit 1 ;; \
    esac; \
    curl --fail --silent --show-error --location --retry 3 \
      "https://github.com/actions/runner/releases/download/v2.337.0/actions-runner-linux-${arquitectura}-2.337.0.tar.gz" -o runner.tar.gz; \
    printf '%s  runner.tar.gz\n' "$suma" | sha256sum -c -; \
    mkdir acciones; tar -xzf runner.tar.gz -C acciones

FROM ubuntu:24.04
RUN apt-get update && apt-get install -y --no-install-recommends \
      ca-certificates curl git gosu libicu74 libssl3t64 libkrb5-3 liblttng-ust1t64 zlib1g \
    && rm -rf /var/lib/apt/lists/* \
    && useradd --create-home --uid 10001 runner \
    && install -d -o runner -g runner /runner
COPY --from=dockercli /usr/local/bin/docker /usr/local/bin/docker
COPY --from=dockercli /usr/local/libexec/docker/cli-plugins/ /usr/local/libexec/docker/cli-plugins/
COPY --from=descarga /descarga/acciones/ /opt/actions-runner/
COPY entrypoint.sh /usr/local/bin/iniciar-runner
RUN chmod 755 /usr/local/bin/iniciar-runner
WORKDIR /runner
ENTRYPOINT ["/bin/bash", "/usr/local/bin/iniciar-runner"]
CMD ["ejecutar"]
