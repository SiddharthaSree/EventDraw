import { randomUUID } from 'node:crypto';
import { InputError } from './database.js';

export const drawVideos = [];

export async function playDrawVideo(client, event, key) {
  const video = drawVideos.find(v => v.key === key);
  if (!event.videos_enabled || event.status !== 'live' || !video) throw new InputError('Video playback is not available for this event.');
  const active = await client.query('SELECT id FROM video_playbacks WHERE event_id=$1 AND completed_at IS NULL', [event.id]);
  if (active.rows.length) throw new InputError('A video is already playing. Finish or skip it first.');
  const revealing = await client.query('SELECT id FROM draws WHERE event_id=$1 AND reveal_at>clock_timestamp() LIMIT 1', [event.id]);
  if (revealing.rows.length) throw new InputError('Wait for all winner reveals before playing a video.');
  const { rows: rounds } = await client.query('SELECT * FROM rounds WHERE event_id=$1 ORDER BY position', [event.id]);
  const next = rounds.find(r => !r.rolled_at);
  if (key === 'credits' ? !rounds.length || Boolean(next) :
    !next || next.rolls_completed !== 0 || `round-${next.position}` !== key) {
    throw new InputError('This video is not available at the current round.');
  }
  const { rows: [playback] } = await client.query(
    'INSERT INTO video_playbacks(id,event_id,video_key,started_at) VALUES($1,$2,$3,clock_timestamp()) RETURNING *',
    [randomUUID(), event.id, key]);
  return playback;
}
