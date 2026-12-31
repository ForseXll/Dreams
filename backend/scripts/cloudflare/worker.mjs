const types = { jpg: 'jpeg', jpeg: 'jpeg', png: 'png', webp: 'webp', avif: 'avif', gif: 'gif' };

export default {
  async fetch(request, env, ctx) {
    const { pathname, search } = new URL(request.url);
    const match = /^\/items\/[a-f0-9-]{32,64}\/(?:v\d+\/)?original\.(jpg|jpeg|png|webp|avif|gif)$/.exec(pathname);
    if (!match || search) return new Response(null, { status: 404 });
    if (!['GET', 'HEAD'].includes(request.method)) {
      return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
    }

    const cache = caches.default;
    const key = new Request(request.url);
    const hit = await cache.match(key);
    if (hit) return request.method === 'HEAD' ? new Response(null, hit) : hit;

    const object = await env.IMAGES.get(pathname.slice(1));
    if (!object) return new Response(null, { status: 404 });
    const response = new Response(object.body, { headers: {
      'Content-Type': 'image/' + types[match[1]],
      'X-Content-Type-Options': 'nosniff',
      'ETag': object.httpEtag,
      'Cache-Control': 'public, max-age=86400, immutable',
    } });
    ctx.waitUntil(cache.put(key, response.clone()));
    return request.method === 'HEAD' ? new Response(null, response) : response;
  },
};
