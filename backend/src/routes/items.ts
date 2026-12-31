import { InvalidImage, verifyAttachment } from '../lib/media';
import { z } from 'zod';
import { db } from '../db/index';
import { catalogTable } from '../db/schema';
import { eq, desc, like, sql } from 'drizzle-orm';
import { authMiddleware, hasAnyPermission, requirePermission } from '../middleware/auth';

const items = catalogTable();

function attachmentError(reply, error) {
  if (error instanceof InvalidImage || error.name === 'NotFound') {
    return reply.code(400).send({ error: 'Invalid or unauthorized image reference' });
  }
  return reply.code(503).send({ error: 'Image verification unavailable' });
}

const createItemSchema = z.object({
  title: z.string().min(1),
  description: z.string(),
  image: z.string().optional(),
  largeImage: z.string().optional(),
  price: z.number().int().positive(),
});

const updateItemSchema = z.object({
  title: z.string().min(1).optional(),
  description: z.string().optional(),
  image: z.string().optional(),
  largeImage: z.string().optional(),
  price: z.number().int().positive().optional(),
});

export async function itemRoutes(fastify) {
  fastify.get('/items', {
    schema: {
      tags: ['Items'],
      summary: 'List items',
      querystring: {
        type: 'object',
        properties: {
          skip: { type: 'integer', minimum: 0, maximum: 2147483647, default: 0 },
          take: { type: 'integer', minimum: 1, maximum: 100, default: 10 },
          search: { type: 'string' },
        },
      },
      response: {
        200: {
          type: 'object',
          properties: {
            items: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'integer' },
                  title: { type: 'string' },
                  description: { type: 'string' },
                  image: { type: 'string' },
                  largeImage: { type: 'string' },
                  price: { type: 'integer' },
                  userId: { type: 'integer' },
                  createdAt: { type: 'string', format: 'date-time' },
                  updatedAt: { type: 'string', format: 'date-time' },
                },
              },
            },
            total: { type: 'integer' },
            skip: { type: 'integer' },
            take: { type: 'integer' },
          },
        },
      },
    },
  }, async (request) => {
    const skip = parseInt(request.query?.skip) || 0;
    const take = parseInt(request.query?.take) || 10;
    const search = request.query?.search;

    const where = search ? like(items.title, `%${search}%`) : undefined;

    const [itemsList, count] = await Promise.all([
      db
        .select()
        .from(items)
        .where(where)
        .orderBy(desc(items.id))
        .limit(take)
        .offset(skip),
      db.select({ count: sql`count(*)::int` }).from(items).where(where),
    ]);

    return {
      items: itemsList,
      total: count[0]?.count || 0,
      skip,
      take,
    };
  });

  fastify.get('/items/:id', {
    schema: {
      tags: ['Items'],
      summary: 'Get item by ID',
      params: {
        type: 'object',
        required: ['id'],
        properties: {
          id: { type: 'string' },
        },
      },
      response: {
        200: {
          type: 'object',
          properties: {
            id: { type: 'integer' },
            title: { type: 'string' },
            description: { type: 'string' },
            image: { type: 'string' },
            largeImage: { type: 'string' },
            price: { type: 'integer' },
            userId: { type: 'integer' },
            createdAt: { type: 'string', format: 'date-time' },
            updatedAt: { type: 'string', format: 'date-time' },
          },
        },
        400: {
          type: 'object',
          properties: {
            error: { type: 'string' },
          },
        },
        404: {
          type: 'object',
          properties: {
            error: { type: 'string' },
          },
        },
      },
    },
  }, async (request, reply) => {
    const id = parseInt(request.params.id);

    if (isNaN(id)) {
      return reply.status(400).send({ error: 'Invalid item ID' });
    }

    const [item] = await db.select().from(items).where(eq(items.id, id)).limit(1);

    if (!item) {
      return reply.status(404).send({ error: 'Item not found' });
    }

    return item;
  });

  fastify.post('/items', {
    schema: {
      tags: ['Items'],
      summary: 'Create a new item',
      security: [{ bearerAuth: [] }],
      body: {
        type: 'object',
        required: ['title', 'description', 'price'],
        properties: {
          title: { type: 'string', minLength: 1 },
          description: { type: 'string' },
          image: { type: 'string' },
          largeImage: { type: 'string' },
          price: { type: 'integer', minimum: 1 },
        },
      },
      response: {
        200: {
          type: 'object',
          properties: {
            id: { type: 'integer' },
            title: { type: 'string' },
            description: { type: 'string' },
            image: { type: 'string' },
            largeImage: { type: 'string' },
            price: { type: 'integer' },
            userId: { type: 'integer' },
            createdAt: { type: 'string', format: 'date-time' },
            updatedAt: { type: 'string', format: 'date-time' },
          },
        },
      },
    },
    preHandler: [authMiddleware, requirePermission('ITEMCREATE')],
  }, async (request, reply) => {
    const data = createItemSchema.parse(request.body);
    try {
      await verifyAttachment(request.user.userId, data);
    } catch (error) {
      return attachmentError(reply, error);
    }

    const [item] = await db
      .insert(items)
      .values({
        title: data.title,
        description: data.description,
        image: data.image,
        largeImage: data.largeImage,
        price: data.price,
        userId: request.user.userId,
      })
      .returning();

    return item;
  });

  fastify.put('/items/:id', {
    schema: {
      tags: ['Items'],
      summary: 'Update an item',
      security: [{ bearerAuth: [] }],
      params: {
        type: 'object',
        required: ['id'],
        properties: {
          id: { type: 'string' },
        },
      },
      body: {
        type: 'object',
        properties: {
          title: { type: 'string', minLength: 1 },
          description: { type: 'string' },
          image: { type: 'string' },
          largeImage: { type: 'string' },
          price: { type: 'integer', minimum: 1 },
        },
      },
      response: {
        200: {
          type: 'object',
          properties: {
            id: { type: 'integer' },
            title: { type: 'string' },
            description: { type: 'string' },
            image: { type: 'string' },
            largeImage: { type: 'string' },
            price: { type: 'integer' },
            userId: { type: 'integer' },
            createdAt: { type: 'string', format: 'date-time' },
            updatedAt: { type: 'string', format: 'date-time' },
          },
        },
        400: {
          type: 'object',
          properties: {
            error: { type: 'string' },
          },
        },
        403: {
          type: 'object',
          properties: {
            error: { type: 'string' },
          },
        },
        404: {
          type: 'object',
          properties: {
            error: { type: 'string' },
          },
        },
      },
    },
    preHandler: authMiddleware,
  }, async (request, reply) => {
    const id = parseInt(request.params.id);

    if (isNaN(id)) {
      return reply.status(400).send({ error: 'Invalid item ID' });
    }

    const data = updateItemSchema.parse(request.body);

    const [existingItem] = await db.select().from(items).where(eq(items.id, id)).limit(1);

    if (!existingItem) {
      return reply.status(404).send({ error: 'Item not found' });
    }

    const canUpdateAnyItem = hasAnyPermission(request.permissions, ['ADMIN', 'ITEMUPDATE']);

    if (existingItem.userId !== request.user.userId && !canUpdateAnyItem) {
      return reply.status(403).send({ error: 'Not authorized to update this item' });
    }

    try {
      await verifyAttachment(request.user.userId, data, existingItem);
    } catch (error) {
      return attachmentError(reply, error);
    }

    const [item] = await db
      .update(items)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(items.id, id))
      .returning();

    return item;
  });

  fastify.delete('/items/:id', {
    schema: {
      tags: ['Items'],
      summary: 'Delete an item',
      security: [{ bearerAuth: [] }],
      params: {
        type: 'object',
        required: ['id'],
        properties: {
          id: { type: 'string' },
        },
      },
      response: {
        200: {
          type: 'object',
          properties: {
            message: { type: 'string' },
          },
        },
        400: {
          type: 'object',
          properties: {
            error: { type: 'string' },
          },
        },
        403: {
          type: 'object',
          properties: {
            error: { type: 'string' },
          },
        },
        404: {
          type: 'object',
          properties: {
            error: { type: 'string' },
          },
        },
      },
    },
    preHandler: authMiddleware,
  }, async (request, reply) => {
    const id = parseInt(request.params.id);

    if (isNaN(id)) {
      return reply.status(400).send({ error: 'Invalid item ID' });
    }

    const [existingItem] = await db.select().from(items).where(eq(items.id, id)).limit(1);

    if (!existingItem) {
      return reply.status(404).send({ error: 'Item not found' });
    }

    const canDeleteAnyItem = hasAnyPermission(request.permissions, ['ADMIN', 'ITEMDELETE']);

    if (existingItem.userId !== request.user.userId && !canDeleteAnyItem) {
      return reply.status(403).send({ error: 'Not authorized to delete this item' });
    }

    await db.delete(items).where(eq(items.id, id));

    return { message: 'Item deleted successfully' };
  });
}
