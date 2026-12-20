#!/bin/sh
# Bütün tarayıcı testlerini ve mantık testlerini sırayla çalıştırır. Depo kökünden ya da buradan çağrılabilir.
cd "$(dirname "$0")" || exit 1
fail=0
for t in *_test.py; do
  if python3 "$t" > "/tmp/etiket_$t.log" 2>&1; then echo "geçti   $t"; else echo "KALDI   $t  (ayrıntı: /tmp/etiket_$t.log)"; fail=1; fi
done
for t in logic drivers ble-native pdf cuts serial; do
  if node "../$t.test.mjs" > "/tmp/etiket_$t.log" 2>&1; then echo "geçti   $t.test.mjs"; else echo "KALDI   $t.test.mjs  (ayrıntı: /tmp/etiket_$t.log)"; fail=1; fi
done
exit $fail
