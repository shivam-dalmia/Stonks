#!/usr/bin/bash

docker rm -f "local-bigtable"
docker run -d -p 127.0.0.1:8086:8086 --name local-bigtable google/cloud-sdk gcloud beta emulators bigtable start --host-port=0.0.0.0:8086
