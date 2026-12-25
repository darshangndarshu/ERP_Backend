const { prisma } = require('../../config/database');
const logger = require('../../config/logger');
const { parsePagination, buildPaginationMeta } = require('../../utils/pagination');

/**
 * Records an immutable audit log entry without breaking the primary request flow on failure.
 */
const logAudit = async ({
  req = null,
  actor = null,
  action,
  entity,
  entityId = null,
  beforeState = null,
  afterState = null,
}) => {
  try {
    const resolvedActor = actor || req?.user || null;
    await prisma.auditLog.create({
      data: {
        actorId: resolvedActor?.id || null,
        actorEmail: resolvedActor?.email || null,
        action,
        entity,
        entityId: entityId ? String(entityId) : null,
        ipAddress: req?.ip || null,
        userAgent: req?.get?.('user-agent') || null,
        beforeState: beforeState || undefined,
        afterState: afterState || undefined,
      },
    });
  } catch (err) {
    logger.error('Failed to write audit log', { error: err.message, action, entity, entityId });
  }
};

const listAuditLogs = async (query) => {
  const { page, limit, skip } = parsePagination(query, 25);
  const where = {};

  if (query.action) where.action = query.action.toUpperCase();
  if (query.entity) where.entity = query.entity;
  if (query.actorId) where.actorId = query.actorId;
  if (query.entityId) where.entityId = query.entityId;

  const [items, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        actor: {
          select: { id: true, email: true, displayName: true, role: true },
        },
      },
    }),
    prisma.auditLog.count({ where }),
  ]);

  return {
    items,
    meta: buildPaginationMeta({ total, page, limit }),
  };
};

module.exports = {
  logAudit,
  listAuditLogs,
};
