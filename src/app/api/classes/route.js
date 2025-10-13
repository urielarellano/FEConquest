import Class from '@/models/class';
import { connectToDB } from '@/lib/mongoose';

export async function GET(req) {
  try {
    await connectToDB();

    const { searchParams } = new URL(req.url);
    const namesParam = searchParams.get('names');

    if (!namesParam) {
      return Response.json({ error: 'No class names provided' }, { status: 400 });
    }

    const classNames = namesParam.split(',');
    const classes = await Class.find({ class: { $in: classNames } }, '-_id');

    if (!classes.length) {
      return Response.json({ error: 'No classes found' }, { status: 404 });
    }

    return Response.json(classes);
  } catch (err) {
    return Response.json({ error: err.message }, { status: 500 });
  }
}
