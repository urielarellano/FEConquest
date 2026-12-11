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

    const nextChar = await Character.findOne(
      { _id: { $gt: current._id } },
      'name gender fathers mothers personalSkill growthRates maxStats baseClass heartSets partnerSets buddySets Boon Bane capturedIn -_id'
    ).sort({ _id: 1 });

    if (!nextChar) {
      return Response.json({ error: 'No next character found' }, { status: 404 });
    }

    return Response.json(nextChar);
  } catch (err) {
    console.error(err);
    return Response.json({ error: 'Error finding next character' }, { status: 500 });
  }
}
