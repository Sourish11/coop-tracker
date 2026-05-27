import axios from 'axios';

export async function scrapeLever(slug) {
  const url = `https://api.lever.co/v0/postings/${slug}?mode=json`;
  const { data } = await axios.get(url, { timeout: 12000 });
  const jobs = Array.isArray(data) ? data : [];
  return jobs.map(job => ({
    id: `lever:${slug}:${job.id}`,
    title: job.text,
    location: job.categories?.location || job.categories?.allLocations?.[0] || '',
    url: job.hostedUrl,
    posted_at: job.createdAt ? new Date(job.createdAt).toISOString() : null,
    raw: JSON.stringify({ id: job.id, title: job.text, location: job.categories?.location }),
  }));
}
