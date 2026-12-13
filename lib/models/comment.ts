import mongoose, { Schema, type Model as MongooseModel } from "mongoose";

/**
 * One comment thread per model, shared by all of that model's pages.
 * Short field names keep each document ~150-300 bytes; the creation time comes
 * from the ObjectId, so there is no separate date field.
 *
 *  m  model id          n  display name        t  text
 *  pg page path it was posted from (admin context)
 *  h  salted hash of the poster's IP (rate limiting / spotting spammers; not reversible)
 *  st 0 = visible, 1 = hidden by admin
 */
export interface IComment {
  _id: mongoose.Types.ObjectId;
  m: mongoose.Types.ObjectId;
  n: string;
  t: string;
  pg?: string;
  h?: string;
  st: number;
}

const CommentSchema = new Schema<IComment>(
  {
    m: { type: Schema.Types.ObjectId, required: true },
    n: { type: String, required: true, maxlength: 40 },
    t: { type: String, required: true, maxlength: 500 },
    pg: { type: String, maxlength: 160 },
    h: { type: String, maxlength: 16 },
    st: { type: Number, default: 0 },
  },
  { versionKey: false, collection: "comments" },
);

// Public thread: newest-first pages of a model's visible comments (also serves counts).
CommentSchema.index({ m: 1, st: 1, _id: -1 });
// Admin: everything from one poster (spam clean-up).
CommentSchema.index({ h: 1, _id: -1 });
// Admin "hidden" filter; tiny because only hidden comments are in it.
CommentSchema.index({ st: 1, _id: -1 }, { partialFilterExpression: { st: 1 }, name: "hidden_recent" });

const Comment: MongooseModel<IComment> =
  (mongoose.models.Comment as MongooseModel<IComment>) || mongoose.model<IComment>("Comment", CommentSchema);

export default Comment;
