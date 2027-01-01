import { builtStories } from './instagram-stories.mjs';
import { findStory, listStories, prepareInstagram, previewOptions } from './instagram-preparation.mjs';

const options = previewOptions();
const stories = builtStories();
if (options.list || !options.story) listStories(stories);
else await prepareInstagram(findStory(stories, options), options);
