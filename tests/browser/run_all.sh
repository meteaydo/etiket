#!/bin/sh
# Bütün tarayıcı testlerini ve mantık testlerini sırayla çalıştırır. Depo kökünden ya da buradan çağrılabilir.
cd "$(dirname "$0")" || exit 1
fail=0
for t in *_test.py; do
  if python3 "$t" > "/tmp/etiket_$t.log" 2>&1; then echo "geçti   $t"; else echo "KALDI   $t  (ayrıntı: /tmp/etiket_$t.log)"; fail=1; fi
done
if node ../logic.test.mjs > /tmp/etiket_logic.log 2>&1; then echo "geçti   logic.test.mjs"; else echo "KALDI   logic.test.mjs"; fail=1; fi
exit $fail
