import axios from 'axios';

export async function scrapeGreenhouse(slug) {
  const url = `https://boards-api.greenhouse.io/v1/boards/${slug}/jobs?content=false`;
  const { data } = await axios.get(url, { timeout: 12000 });
  return (data.jobs || []).map(job => ({
    id: `greenhouse:${slug}:${job.id}`,
    title: job.title,
    location: job.location?.name || '',
    url: job.absolute_url,
    posted_at: job.updated_at || null,
    raw: JSON.stringify({ id: job.id, title: job.title, location: job.location?.name }),
  }));
}
