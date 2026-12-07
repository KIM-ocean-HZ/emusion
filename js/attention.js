// Where the listener's attention is read from.
//
// On a computer people look with their eyes and point with the mouse, so the pointer says what
// they attend to. Where there is no pointer (a phone, a headset), where it is busy steering the
// view (a drag, the glide at the screen's edge), while the guide moves the view, or once the
// mouse has been left lying, the centre of the view is used instead.

export const POINTER_STALE = 30; // seconds without moving before the pointer stops counting

export function attentionSource({ hasPointer, overScene, sinceMove, steering, vr, guiding }) {
  if (!hasPointer || vr || guiding || !overScene || steering) return 'view';
  return sinceMove <= POINTER_STALE ? 'pointer' : 'view';
}
