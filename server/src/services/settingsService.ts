import { Settings, ISettings } from '../models/Settings';

export async function getSettings(): Promise<ISettings> {
  let doc = await Settings.findOne({ key: 'default' });
  if (!doc) {
    doc = await Settings.create({ key: 'default' });
  }
  return doc;
}
