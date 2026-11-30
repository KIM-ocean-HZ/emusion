#!/usr/bin/env bash
# Downloads the four stand-in 360° clips and makes the files the page plays.
#
#   tools/prepare-videos.sh            (run from this folder)
#
# Needs yt-dlp and ffmpeg (brew install yt-dlp ffmpeg). The clips are YouTube videos used only
# for internal demonstration (owner's decision, 30 November 2026). The outputs are ignored by
# Git and must not be published. Replace them with licensed or our own footage before any
# public showing.
#
# For each scene this writes:
#   assets/video/<scene>-hd.mp4   3840×1920 H.264, for laptops and headsets
#   assets/video/<scene>-sd.mp4   2048×1024 H.264, for phones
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
)
C=2 # crossfade seconds for looping scenes

for row in "${SCENES[@]}"; do
  IFS='|' read -r scene id start end loop <<<"$row"
  src="$SOURCE_DIR/$scene.mkv"
  if [ ! -f "$src" ]; then
    echo "Downloading $scene ($id, ${start}-${end} s)…"
    yt-dlp -q --no-warnings -f "401+140/313+140/bv*[height<=2160]+ba" \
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
  echo "Encoding $scene (${D} s from ${OFF} s, loop=$loop)…"

  if [ "$loop" = 1 ]; then
    # Output = [C, E) followed by [E, D) fading into [0, C): its last frame meets its first.
    graph="[0:v]fps=30,setpts=PTS-STARTPTS,split=3[v1][v2][v3];
      [v1]trim=start=$C:end=$E,setpts=PTS-STARTPTS[body];
      [v2]trim=start=$E:end=$D,setpts=PTS-STARTPTS[tail];
      [v3]trim=start=0:end=$C,setpts=PTS-STARTPTS,format=yuva420p,fade=t=in:st=0:d=$C:alpha=1[head];
      [tail][head]overlay=format=auto[blend];
      [body][blend]concat=n=2:v=1:a=0,format=yuv420p,split=2[hd0][sd0];
      [hd0]scale=3840:1920[hd];[sd0]scale=2048:1024[sd];
      [0:a]aresample=48000,asetpts=PTS-STARTPTS,asplit=3[a1][a2][a3];
      [a1]atrim=start=$C:end=$E,asetpts=PTS-STARTPTS[abody];
      [a2]atrim=start=$E:end=$D,asetpts=PTS-STARTPTS,afade=t=out:st=0:d=$C:curve=qsin[atail];
      [a3]atrim=start=0:end=$C,asetpts=PTS-STARTPTS,afade=t=in:st=0:d=$C:curve=qsin[ahead];
      [atail][ahead]amix=inputs=2:normalize=0[ablend];
      [abody][ablend]concat=n=2:v=0:a=1,asplit=2[ahd][asd]"
  else
    graph="[0:v]fps=30,setpts=PTS-STARTPTS,trim=start=0:end=$D,format=yuv420p,split=2[hd0][sd0];
      [hd0]scale=3840:1920[hd];[sd0]scale=2048:1024[sd];
      [0:a]aresample=48000,asetpts=PTS-STARTPTS,atrim=start=0:end=$D,asplit=2[ahd][asd]"
  fi

  ffmpeg -nostdin -loglevel error -y -ss "$OFF" -i "$src" -filter_complex "$graph" \
    -map "[hd]" -map "[ahd]" -c:v h264_videotoolbox -b:v 16M -maxrate 20M -g 60 -profile:v high \
      -c:a aac -b:a 160k -ac 2 -movflags +faststart "assets/video/$scene-hd.mp4" \
    -map "[sd]" -map "[asd]" -c:v h264_videotoolbox -b:v 6M -maxrate 8M -g 60 -profile:v high \
      -c:a aac -b:a 160k -ac 2 -movflags +faststart "assets/video/$scene-sd.mp4"

  ffmpeg -nostdin -loglevel error -y -ss 3 -i "assets/video/$scene-sd.mp4" -frames:v 1 \
    -vf scale=1024:512 -q:v 4 "assets/posters/$scene.jpg"
done

ls -la assets/video assets/posters
