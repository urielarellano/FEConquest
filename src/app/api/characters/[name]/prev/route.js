import { getCharacterModel } from '@/models/character';
import { connectToDB } from '@/lib/mongoose';

export async function GET(req, context) {
  const Character = getCharacterModel(req);
  const { params } = context;
  try {
    const parries = await params;
    const char_name = parries.name;
    await connectToDB();

    const current = await Character.findOne({ name: char_name }, '_id');
    if (!current) {
      return Response.json({ error: 'Current Character not found' }, { status: 404 });
    }

    const prevChar = await Character.findOne(
      { _id: { $lt: current._id } },
      'name gender fathers mothers personalSkill growthRates maxStats baseClass heartSets partnerSets buddySets Boon Bane capturedIn -_id'
    ).sort({ _id: -1 });

    if (!prevChar) {
      return Response.json({ error: 'No previous character found' }, { status: 404 });
    }

    return Response.json(prevChar);
  } catch (err) {
    console.error(err);
    return Response.json({ error: 'Error finding previous character' }, { status: 500 });
  }
}
