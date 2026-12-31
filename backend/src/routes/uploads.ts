import { authorizeUpload, completeUpload, InvalidImage, uploadProvider } from '../lib/media';
import { z } from 'zod';
import { authMiddleware, requirePermission } from '../middleware/auth';
import { createSignedUploadParams, uploadToCloudinary } from '../lib/cloudinary';

const signUploadSchema = z.object({
  folder: z.string().min(1).optional(),
  publicId: z.string().min(1).optional(),
});

const signatureFields = {
  apiKey: { type: 'string' },
  cloudName: { type: 'string' },
  folder: { type: 'string' },
  publicId: { type: 'string' },
  signature: { type: 'string' },
  timestamp: { type: 'integer' },
};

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
        200: { type: 'object', required: ['provider'], properties: {
          provider: { type: 'string', enum: ['cloudinary', 'r2'] },
          ...signatureFields, uploadId: { type: 'string' }, uploadUrl: { type: 'string' },
        } },
      },
    },
  }, async (request, reply) => {
    reply.header('Cache-Control', 'no-store');
    try {
      if (uploadProvider() === 'cloudinary') return { provider: 'cloudinary', ...createSignedUploadParams() };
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
      if (uploadProvider() !== 'r2') return reply.code(409).send({ error: 'R2 uploads disabled' });
      return await completeUpload(request.user.userId, request.body.uploadId);
    } catch (error) {
      if (error instanceof InvalidImage) return reply.code(400).send({ error: error.message });
      if (error.name === 'NoSuchKey') return reply.code(404).send({ error: 'Upload not found' });
      return reply.code(503).send({ error: 'Image storage unavailable' });
    }
  });

  const legacyPermissions = [...permissions, async (_request, reply) => {
    if (uploadProvider() !== 'cloudinary') {
      return reply.code(409).send({ error: 'Cloudinary uploads are disabled. Refresh and retry the upload.' });
    }
  }];

  fastify.post('/uploads/cloudinary/sign', {
    schema: {
      tags: ['Uploads'],
      summary: 'Create signed Cloudinary upload parameters',
      security: [{ bearerAuth: [] }],
      body: {
        type: 'object',
        properties: {
          folder: { type: 'string' },
          publicId: { type: 'string' },
        },
      },
      response: {
        200: {
          type: 'object',
          properties: signatureFields,
        },
      },
    },
    preHandler: legacyPermissions,
  }, async (request) => {
    const body = signUploadSchema.parse(request.body || {});
    return createSignedUploadParams(body);
  });

  fastify.post('/uploads/cloudinary', {
    schema: {
      tags: ['Uploads'],
      summary: 'Upload an image to Cloudinary through the backend',
      security: [{ bearerAuth: [] }],
      consumes: ['multipart/form-data'],
      response: {
        200: {
          type: 'object',
          properties: {
            image: { type: 'string' },
            largeImage: { type: 'string' },
            originalFilename: { type: 'string' },
            publicId: { type: 'string' },
            resourceType: { type: 'string' },
          },
        },
        400: {
          type: 'object',
          properties: {
            error: { type: 'string' },
          },
        },
      },
    },
    preHandler: legacyPermissions,
  }, async (request, reply) => {
    const file = await request.file();

    if (!file) {
      return reply.status(400).send({ error: 'File is required' });
    }

    const cloudinaryResponse = await uploadToCloudinary({
      file: new Blob([await file.toBuffer()], { type: file.mimetype }),
      fileName: file.filename,
    });

    return {
      image: cloudinaryResponse.secure_url,
      largeImage: cloudinaryResponse.eager?.[0]?.secure_url || cloudinaryResponse.secure_url,
      originalFilename: cloudinaryResponse.original_filename || file.filename,
      publicId: cloudinaryResponse.public_id,
      resourceType: cloudinaryResponse.resource_type,
    };
  });
}
