#!/usr/bin/env bash
# Downloads the ten 360° clips and makes the files the page plays.
#
#   tools/prepare-videos.sh            (run from this folder)
#
# Needs yt-dlp and ffmpeg (brew install yt-dlp ffmpeg). The clips are YouTube videos, used for
# the presentation with their sources credited (decided 2 December 2026). The
# outputs are ignored by Git (each file is far too large for Git), so every
# copy of the project makes its own. A scene whose files already exist and decode is skipped;
# delete its files to make them again.
#
# For each scene this writes:
#   assets/video/<scene>-uhd.mp4  5760×2880 HEVC (only from 8K sources), for computers that decode HEVC
#   assets/video/<scene>-hd.mp4   3840×1920 H.264, for laptops and headsets
#   assets/video/<scene>-sd.mp4   2048×1024 H.264, for phones and the remote link
#   assets/posters/<scene>.jpg    1024×512 still for the start screen
# Looping scenes get a 2-second crossfade from their end into their start, so the loop has no seam.

set -euo pipefail
cd "$(dirname "$0")/.."

SOURCE_DIR="${SOURCE_DIR:-.source}"
mkdir -p "$SOURCE_DIR" assets/video assets/posters

# scene | YouTube id | start s | end s | loop
SCENES=(
  "beach|zPBPOJfdSoU|10|220|1"
  "dawn|O4y8F_T9LE8|3|268|0"
  "jungle|gkQ9CO_RsbE|2|140|1"
  "winter|SvWqY-m9lY4|600|840|1"
  "falls|IyV7mUSlNas|20|260|1"
  "alpine|l1_N190Zrw8|20|260|1"
  "autumn|ygqgcIucAUE|900|1140|1"
  "desert|DGIhoA9suP8|300|540|1"
  "coast|R0ZithbJtuI|30|270|1"
  "garden|5uzrt2R1_HY|60|300|1"
)
C=2 # crossfade seconds for looping scenes

for row in "${SCENES[@]}"; do
  IFS='|' read -r scene id start end loop <<<"$row"
  src="$SOURCE_DIR/$scene.mkv"
  done=1
  for tier in hd sd; do
    f="assets/video/$scene-$tier.mp4"
    if [ ! -f "$f" ] || [ -n "$(ffmpeg -nostdin -v error -t 2 -i "$f" -f null - 2>&1 | head -1)" ]; then done=0; fi
  done
  if [ "$done" = 1 ] && [ -f "assets/posters/$scene.jpg" ]; then
    echo "Skipping $scene (already made)."
    continue
  fi
  if [ ! -f "$src" ]; then
    echo "Downloading $scene ($id, ${start}-${end} s)…"
    yt-dlp -q --no-warnings -f "571+251/401+251/313+251/bv*+ba" \
      --download-sections "*${start}-${end}" --merge-output-format mkv \
      -o "$SOURCE_DIR/$scene.%(ext)s" -- "$id"
  fi

  # A downloaded section's picture starts at an earlier keyframe than its sound, and its sound
  # can stop early. Use only the stretch where both are present, so they stay in sync and a loop
  # never has a silent gap. (The container's start_time is not reliable here: read the packets.)
  pts() { ffprobe -v error -select_streams "$1" -show_entries packet=pts_time -of csv=p=0 "$src" | grep -E '^[0-9.]+$' | sort -n; }
  VS=$(pts v:0 | awk 'NR==1'); VE=$(pts v:0 | tail -1)
  AS=$(pts a:0 | awk 'NR==1'); AE=$(pts a:0 | tail -1)
  OFF=$(python3 -c "print(max($VS, $AS))")
  D=$(python3 -c "import math;print(math.floor(min($VE, $AE) - max($VS, $AS)) - 0.5)")
  E=$(python3 -c "print($D - $C)") # where the crossfade into the start begins
  # Keep the source's frame rate (24 fps footage would judder if forced to 30).
  FPS=$(ffprobe -v error -select_streams v:0 -show_entries stream=r_frame_rate -of default=nw=1:nk=1 "$src" | python3 -c "import sys,fractions;print(round(float(fractions.Fraction(sys.stdin.read().strip()))))")
  echo "Encoding $scene (${D} s from ${OFF} s, loop=$loop)…"

  if [ "$loop" = 1 ]; then
    # Output = [C, E) followed by [E, D) fading into [0, C): its last frame meets its first.
    graph="[0:v]fps=$FPS,setpts=PTS-STARTPTS,split=3[v1][v2][v3];
      [v1]trim=start=$C:end=$E,setpts=PTS-STARTPTS[body];
      [v2]trim=start=$E:end=$D,setpts=PTS-STARTPTS[tail];
      [v3]trim=start=0:end=$C,setpts=PTS-STARTPTS,format=yuva420p,fade=t=in:st=0:d=$C:alpha=1[head];
      [tail][head]overlay=format=auto[blend];
      [body][blend]concat=n=2:v=1:a=0,format=yuv420p,split=3[uhd0][hd0][sd0];
      [uhd0]scale=5760:2880:flags=lanczos[uhd];[hd0]scale=3840:1920:flags=lanczos[hd];[sd0]scale=2048:1024:flags=lanczos[sd];
      [0:a]aresample=48000,asetpts=PTS-STARTPTS,asplit=3[a1][a2][a3];
      [a1]atrim=start=$C:end=$E,asetpts=PTS-STARTPTS[abody];
      [a2]atrim=start=$E:end=$D,asetpts=PTS-STARTPTS,afade=t=out:st=0:d=$C:curve=qsin[atail];
      [a3]atrim=start=0:end=$C,asetpts=PTS-STARTPTS,afade=t=in:st=0:d=$C:curve=qsin[ahead];
      [atail][ahead]amix=inputs=2:normalize=0[ablend];
      [abody][ablend]concat=n=2:v=0:a=1,asplit=3[auhd][ahd][asd]"
  else
    graph="[0:v]fps=$FPS,setpts=PTS-STARTPTS,trim=start=0:end=$D,format=yuv420p,split=3[uhd0][hd0][sd0];
      [uhd0]scale=5760:2880:flags=lanczos[uhd];[hd0]scale=3840:1920:flags=lanczos[hd];[sd0]scale=2048:1024:flags=lanczos[sd];
      [0:a]aresample=48000,asetpts=PTS-STARTPTS,atrim=start=0:end=$D,asplit=3[auhd][ahd][asd]"
  fi

  # Only an 8K source is worth a 5.7K file; otherwise the UHD output is discarded.
  width=$(ffprobe -v error -select_streams v:0 -show_entries stream=width -of default=nw=1:nk=1 "$src")
  uhd_out="assets/video/$scene-uhd.mp4"
  [ "$width" -ge 7000 ] || uhd_out="/dev/null"
  ffmpeg -nostdin -loglevel error -y -ss "$OFF" -i "$src" -filter_complex "$graph" \
    -map "[uhd]" -map "[auhd]" -c:v hevc_videotoolbox -tag:v hvc1 -b:v 45M -maxrate 60M -g 60 -profile:v main \
      -c:a aac -b:a 256k -ac 2 -movflags +faststart -f mp4 "$uhd_out" \
    -map "[hd]" -map "[ahd]" -c:v h264_videotoolbox -b:v 35M -maxrate 45M -g 60 -profile:v high \
      -c:a aac -b:a 256k -ac 2 -movflags +faststart "assets/video/$scene-hd.mp4" \
    -map "[sd]" -map "[asd]" -c:v h264_videotoolbox -b:v 10M -maxrate 14M -g 60 -profile:v high \
      -c:a aac -b:a 192k -ac 2 -movflags +faststart "assets/video/$scene-sd.mp4"

  # Every file must decode cleanly (an interrupted or overlapping run can leave a broken one).
  for f in assets/video/$scene-*.mp4; do
    if [ -n "$(ffmpeg -nostdin -v error -t 2 -i "$f" -f null - 2>&1 | head -1)" ]; then
      echo "Broken output: $f. Delete it and run this script again." >&2
      exit 1
    fi
  done

  ffmpeg -nostdin -loglevel error -y -ss 3 -i "assets/video/$scene-sd.mp4" -frames:v 1 \
    -vf scale=1024:512 -q:v 4 "assets/posters/$scene.jpg"
done

ls -la assets/video assets/posters
