import mongoose from 'mongoose';

/** Numbers handed out one at a time, such as product codes. $inc is atomic, so two posters never get the same one. */
const counterSchema = new mongoose.Schema({ _id: String, seq: { type: Number, default: 0 } }, { versionKey: false });
const Counter = mongoose.model('Counter', counterSchema);

export async function nextNumber(name) {
  const { seq } = await Counter.findOneAndUpdate({ _id: name }, { $inc: { seq: 1 } }, { upsert: true, returnDocument: 'after' });
  return seq;
}

export default Counter;
