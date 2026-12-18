import Faq, { FAQ_TOPICS } from '../models/Faq.js';
import Settings from '../models/Settings.js';
import { ApiError } from '../utils/ApiError.js';

const sorted = () => Faq.find().sort({ sortOrder: 1, createdAt: 1 }).lean();

/** Every topic with its questions, for the shop. */
export async function listFaqs(_req, res) {
  const [found, { polaroidsEnabled }] = await Promise.all([sorted(), Settings.get()]);
  // While polaroids are off, no topic or question about them is shown. They stay in the database.
  const all = polaroidsEnabled ? found : found.filter((q) => q.topic !== 'polaroids' && !/polaroid/i.test(`${q.question} ${q.answer}`));
  res.json({
    topics: FAQ_TOPICS.map((t) => ({
      ...t, questions: all.filter((q) => q.topic === t.key).map(({ _id, question, answer, showOnHome }) => ({ _id, question, answer, showOnHome })),
    })).filter((t) => t.questions.length),
  });
}

export const adminFaqs = async (_req, res) => res.json({ topics: FAQ_TOPICS, faqs: await sorted() });

export async function createFaq(req, res) {
  const last = await Faq.findOne({ topic: req.valid.body.topic }).sort({ sortOrder: -1 }).lean();
  res.status(201).json({ faq: await Faq.create({ ...req.valid.body, sortOrder: (last?.sortOrder ?? -1) + 1 }) });
}

export async function updateFaq(req, res) {
  const faq = await Faq.findById(req.valid.params.id);
  if (!faq) throw new ApiError(404, 'Question not found');
  if (req.valid.body.topic !== faq.topic) {
    const last = await Faq.findOne({ topic: req.valid.body.topic }).sort({ sortOrder: -1 }).lean();
    faq.sortOrder = (last?.sortOrder ?? -1) + 1; // goes to the end of its new topic
  }
  await faq.set(req.valid.body).save();
  res.json({ faq });
}

export async function deleteFaq(req, res) {
  if (!(await Faq.findByIdAndDelete(req.valid.params.id))) throw new ApiError(404, 'Question not found');
  res.json({ ok: true });
}

/** The new order of one topic. A question dragged in from another topic moves with it. */
export async function reorderFaqs(req, res) {
  const { topic, ids } = req.valid.body;
  await Faq.bulkWrite(ids.map((_id, sortOrder) => ({ updateOne: { filter: { _id }, update: { sortOrder, topic } } })));
  res.json({ ok: true });
}
