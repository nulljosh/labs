#!/bin/zsh
# put.sh <folder of dressed sets> <set:app:localization:TYPE[:WxH]> ...   replaces that picture set on a draft. Submits nothing.
# The old pictures on the draft are deleted, so copy them to _attic first. WxH is for Apple's older sizes, when the draft already has a set for them.
cd $1; shift
for a in $@; do
  p=(${(s.:.)a}); dir=$p[1]
  if [ -n "$p[5]" ]; then rm -rf $dir@$p[4]; mkdir $dir@$p[4]; for f in $dir/*.png; do magick $f -resize $p[5]! -alpha off $dir@$p[4]/${f:t}; done; dir=$dir@$p[4]; fi
  asc screenshots upload --app $p[2] --version-localization $p[3] --path $dir --device-type $p[4] --replace --confirm > /tmp/put.$$ 2>&1 && echo "$p[1] $p[4] done" || { echo "$p[1] $p[4] FAILED"; tail -5 /tmp/put.$$; }
  rm -f /tmp/put.$$
done
