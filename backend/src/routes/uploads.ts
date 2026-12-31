import { authorizeUpload, completeUpload, InvalidImage } from '../lib/media';
import { authMiddleware, requirePermission } from '../middleware/auth';

export async function uploadRoutes(fastify) {
  const permissions = [authMiddleware, requirePermission('ITEMCREATE')];
  fastify.post('/uploads/authorize', {
    preHandler: permissions,
    schema: {
      tags: ['Uploads'], summary: 'Authorize a catalog image upload',
      body: {
        type: 'object', required: ['contentType', 'size'],
        properties: { contentType: { type: 'string' }, size: { type: 'integer', minimum: 1 } },
      },
      response: {
        200: { type: 'object', required: ['provider', 'uploadId', 'uploadUrl'], properties: {
          provider: { type: 'string', enum: ['r2'] },
          uploadId: { type: 'string' }, uploadUrl: { type: 'string' },
        } },
      },
    },
  }, async (request, reply) => {
    reply.header('Cache-Control', 'no-store');
    try {
      return await authorizeUpload(request.user.userId, request.body.contentType, request.body.size);
    } catch (error) {
      if (error instanceof InvalidImage) return reply.code(400).send({ error: error.message });
      return reply.code(503).send({ error: 'Image authorization unavailable' });
    }
  });

  fastify.post('/uploads/complete', {
    preHandler: permissions,
    schema: {
      tags: ['Uploads'], summary: 'Validate and publish a staged image',
      body: { type: 'object', required: ['uploadId'], properties: { uploadId: { type: 'string', format: 'uuid' } } },
      response: {
        200: { type: 'object', required: ['image', 'largeImage'], properties: {
          image: { type: 'string' }, largeImage: { type: 'string' },
        } },
      },
    },
  }, async (request, reply) => {
    try {
      return await completeUpload(request.user.userId, request.body.uploadId);
    } catch (error) {
      if (error instanceof InvalidImage) return reply.code(400).send({ error: error.message });
      if (error.name === 'NoSuchKey') return reply.code(404).send({ error: 'Upload not found' });
      return reply.code(503).send({ error: 'Image storage unavailable' });
    }
  });
}
