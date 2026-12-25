const { prisma } = require('../../config/database');
const ApiError = require('../../utils/ApiError');
const { NOTICE_TAG_COLORS, ROLES } = require('../../constants/roles');
const { formatTimeAgo } = require('../../utils/formatters');
const { logAudit } = require('../audit/audit.service');

const formatNoticeDTO = (notice) => ({
  id: notice.id,
  date: new Date(notice.publishedAt).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }),
  publishedAt: notice.publishedAt,
  author: notice.authorName,
  timeAgo: formatTimeAgo(notice.publishedAt),
  title: notice.title,
  content: notice.content,
  priority: notice.priority.toLowerCase(),
  rawPriority: notice.priority,
  audience: notice.audience,
  sectionId: notice.sectionId,
  sectionLabel: notice.section
    ? `${notice.section.class.displayName} - ${notice.section.name}`
    : null,
  tagColor: notice.tagColor || NOTICE_TAG_COLORS[notice.priority] || '#1677ff',
  isPinned: notice.isPinned,
});

const listNotices = async (query = {}, user) => {
  const where = {};

  // Audience scoping per role
  if (user.role === ROLES.TEACHER) {
    where.audience = { in: ['ALL', 'TEACHERS', 'CLASS'] };
  } else if (user.role === ROLES.PARENT || user.role === ROLES.STUDENT) {
    where.audience = { in: ['ALL', 'PARENTS_STUDENTS', 'CLASS'] };
  }

  if (query.priority) {
    where.priority = query.priority.toUpperCase();
  }

  if (query.audience) {
    where.audience = query.audience.toUpperCase();
  }

  if (query.search && query.search.trim()) {
    const q = query.search.trim();
    where.OR = [
      { title: { contains: q, mode: 'insensitive' } },
      { content: { contains: q, mode: 'insensitive' } },
      { authorName: { contains: q, mode: 'insensitive' } },
    ];
  }

  const limit = query.limit ? Math.min(100, parseInt(query.limit, 10) || 20) : 50;

  const notices = await prisma.notice.findMany({
    where,
    take: limit,
    orderBy: [{ isPinned: 'desc' }, { publishedAt: 'desc' }],
    include: {
      section: { include: { class: true } },
    },
  });

  return notices.map(formatNoticeDTO);
};

const getNoticeById = async (id) => {
  const notice = await prisma.notice.findUnique({
    where: { id },
    include: { section: { include: { class: true } } },
  });
  if (!notice) throw ApiError.notFound('Notice not found');
  return formatNoticeDTO(notice);
};

const createNotice = async (payload, req) => {
  // Teachers can only publish class-scoped notices
  let audience = payload.audience;
  let sectionId = payload.sectionId || null;

  if (req.user.role === ROLES.TEACHER) {
    audience = 'CLASS';
    sectionId = sectionId || req.user.teacherProfile?.homeroomSection?.id || null;
    if (!sectionId) {
      throw ApiError.badRequest('Teachers must target a valid class section when publishing a notice');
    }
  }

  const created = await prisma.notice.create({
    data: {
      title: payload.title,
      content: payload.content,
      priority: payload.priority,
      audience,
      sectionId,
      authorId: req.user.id,
      authorName: req.user.role === ROLES.ADMIN ? 'Principal Office' : req.user.displayName,
      tagColor: NOTICE_TAG_COLORS[payload.priority] || '#1677ff',
      isPinned: req.user.role === ROLES.ADMIN ? payload.isPinned : false,
    },
    include: { section: { include: { class: true } } },
  });

  await logAudit({
    req,
    action: 'CREATE',
    entity: 'Notice',
    entityId: created.id,
    afterState: { title: created.title, priority: created.priority, audience: created.audience },
  });

  return formatNoticeDTO(created);
};

const updateNotice = async (id, payload, req) => {
  const existing = await prisma.notice.findUnique({ where: { id } });
  if (!existing) throw ApiError.notFound('Notice not found');

  if (req.user.role === ROLES.TEACHER && existing.authorId !== req.user.id) {
    throw ApiError.forbidden('You can only edit notices you published');
  }

  const updated = await prisma.notice.update({
    where: { id },
    data: {
      ...(payload.title !== undefined && { title: payload.title }),
      ...(payload.content !== undefined && { content: payload.content }),
      ...(payload.priority !== undefined && {
        priority: payload.priority,
        tagColor: NOTICE_TAG_COLORS[payload.priority] || '#1677ff',
      }),
      ...(payload.audience !== undefined && req.user.role === ROLES.ADMIN && { audience: payload.audience }),
      ...(payload.isPinned !== undefined && req.user.role === ROLES.ADMIN && { isPinned: payload.isPinned }),
    },
    include: { section: { include: { class: true } } },
  });

  await logAudit({
    req,
    action: 'UPDATE',
    entity: 'Notice',
    entityId: id,
    afterState: payload,
  });

  return formatNoticeDTO(updated);
};

const deleteNotice = async (id, req) => {
  const existing = await prisma.notice.findUnique({ where: { id } });
  if (!existing) throw ApiError.notFound('Notice not found');

  if (req.user.role === ROLES.TEACHER && existing.authorId !== req.user.id) {
    throw ApiError.forbidden('You can only delete notices you published');
  }

  await prisma.notice.delete({ where: { id } });
  await logAudit({
    req,
    action: 'DELETE',
    entity: 'Notice',
    entityId: id,
    beforeState: { title: existing.title },
  });
};

module.exports = {
  formatNoticeDTO,
  listNotices,
  getNoticeById,
  createNotice,
  updateNotice,
  deleteNotice,
};
