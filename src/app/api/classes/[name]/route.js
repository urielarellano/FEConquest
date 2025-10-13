import Class from '@/models/class';
import { connectToDB } from '@/lib/mongoose';

export async function GET(req, context) {
  const { params } = context;
  try {
    const parries = await params;
    const char_name = parries.name;
    await connectToDB();

    const FEclass = await Class.findOne(
      { class: char_name },
      'classGrowthRates -_id'
    );

    if (!FEclass) {
      return Response.json({ error: 'Class growth rates not found' }, { status: 404 });
    }

    return Response.json(FEclass);
  } catch (err) {
    return Response.json({ error: err.message }, { status: 500 });
  }
}
