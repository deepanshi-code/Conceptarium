// Answers about Conceptarium itself, for Ask: greetings, what the site is, whether it is AI, how to start, and so on.
// `keywords` are the words students are likely to type (matched like any other passage, at triple weight);
// every entry also carries "conceptarium app site", so "what is this app about" finds the right one.

export const GENERAL = [
  {
    id: 'hello',
    keywords: 'hi hii hello hey hiya namaste good morning afternoon evening greetings yo',
    html: `<p><b>Hi! I'm Ask, Conceptarium's built-in helper.</b> Ask me about any concept on the site, for example
      “what is bending moment”, “round robin scheduling” or “how does a transformer work”, or about the site itself,
      like “what is this app about” or “how do I start”.</p>`,
  },
  {
    id: 'about',
    // Named twice so "what is this app" / "what is Conceptarium" picks this overview over the other site answers.
    keywords: 'about purpose for website project idea overview introduction intro describe conceptarium app site',
    html: ({ concepts, subjects }) => `<p><b>Conceptarium is a free, interactive 3D learning site for B.Tech and BCA students.</b>
      It turns ${concepts} concepts from ${subjects} subjects, the ones you are usually told to “imagine”, into 3D models you can
      move: drag a load along a beam, rewire a circuit, watch DNA become a protein.</p>
      <p>Every concept has three tabs: <b>Explore</b> (the model, with “Predict, then check” on many), <b>Practice</b>
      (exam-style numerical problems with step-by-step solutions) and <b>Quiz</b> (two quick questions).</p>`,
  },
  {
    id: 'ai',
    keywords: 'ai artificial intelligence chatgpt gpt gemini claude copilot bot chatbot llm model real human robot smart',
    html: `<p><b>No, Ask is not an AI.</b> It is a small search engine built into the site. It finds the best matching passages
      in Conceptarium's own lessons, quiz explanations and worked examples, and shows where each answer came from.</p>
      <p>That means it is free, instant, works offline and never makes up an answer, but it can only answer what the site
      covers. For anything else it will say so.</p>`,
  },
  {
    id: 'free',
    keywords: 'free cost price pay paid money subscription sign up signup login log account register password premium charge',
    html: `<p><b>Conceptarium is completely free, with no sign-up and no account.</b> Just open a concept and start.
      Your progress is saved on your own device, not on a server.</p>`,
  },
  {
    id: 'offline',
    keywords: 'offline internet install download phone mobile android iphone ios home screen wifi data network connection pwa',
    html: `<p><b>Yes, you can install it and use it offline.</b> Press <b>Install app</b> in the top bar (in Chrome or Edge),
      or “Add to Home screen” from your browser menu on a phone.</p>
      <p>Every concept you open is saved as you go, so those concepts keep working without internet, for example in
      the hostel or on a train.</p>`,
  },
  {
    id: 'start',
    keywords: 'start begin started beginner new first help guide tutorial tour navigate how use where',
    html: `<p><b>A good way to start:</b></p>
      <ol><li>Pick a concept from the home page, by searching or browsing by subject or by your course.</li>
      <li>In <b>Explore</b>, answer the “Predict, then check” question if there is one, then play with the model.</li>
      <li>Try a <b>Practice</b> problem, then take the two-question <b>Quiz</b>.</li></ol>
      <p>For a one-minute guided tour of everything, press <b>Take the tour</b> on the home page.</p>`,
  },
  {
    id: 'progress',
    keywords: 'progress saved save history data privacy private track tracked explored mastered badge star tick score reset clear',
    html: `<p><b>Your progress stays on this device, in your browser.</b> A ✓ means you have explored a concept, a ★ that you
      got its quiz fully right, and the home page counts the practice problems you have solved.</p>
      <p>Nothing is sent anywhere. Clearing your browser data (or the “reset” link on the home page) clears it.</p>`,
  },
  {
    id: 'subjects',
    keywords: 'subjects topics list branches courses syllabus how many concepts which covered available contents engineering',
    html: ({ concepts, subjects, subjectNames }) => `<p><b>${concepts} concepts across ${subjects} subjects:</b> ${subjectNames}.</p>
      <p>On the home page you can filter them by subject or by course (for example Engineering Mechanics or Data Structures).</p>`,
  },
  {
    id: 'maker',
    keywords: 'who made created creator developer author built build behind owner team student',
    html: `<p><b>Conceptarium was made by Deepanshi Agarwal as a student project.</b> Its code is open source under the MIT
      licence, on GitHub at deepanshi-code/Conceptarium.</p>`,
  },
  {
    id: 'report',
    keywords: 'report mistake error wrong bug issue problem feedback suggest suggestion contact improve correction',
    html: `<p><b>Found a mistake or have an idea?</b> Every concept ends with <b>“Spotted a mistake? Report it”</b>, which opens a
      pre-filled report on GitHub with a link to exactly what you were looking at. When Ask can't answer something,
      it also offers a link to suggest that topic.</p>`,
  },
  {
    id: 'predict',
    keywords: 'predict prediction guess check card why',
    html: `<p><b>“Predict, then check”</b> is the gold card at the top of the Explore tab on many concepts. Before touching the
      model you guess what one change will do; then the model plays it out and explains the result. Guessing first is
      one of the best-proven ways to make a concept stick.</p>`,
  },
  {
    id: 'practice',
    keywords: 'practice problems numerical exam questions solve test marks quiz preparation',
    html: `<p><b>Practice and Quiz:</b> the <b>Practice</b> tab gives an exam-style numerical problem with fresh numbers each
      time, a step-by-step solution you can reveal one step at a time, and a button that loads the numbers into the 3D model.
      The <b>Quiz</b> tab has two quick questions; get both right to earn a ★.</p>`,
  },
  {
    id: 'keys',
    keywords: 'keyboard shortcut shortcuts keys hotkey hotkeys ctrl',
    html: `<p><b>Keyboard shortcuts:</b> <b>Ctrl K</b> or <b>/</b> to search, <b>← →</b> for the previous or next concept,
      <b>R</b> to reset the 3D view, <b>F</b> for full screen, and <b>?</b> to show how to use the model.</p>`,
  },
  {
    id: 'thanks',
    keywords: 'thanks thank thx ty great awesome nice cool good helpful love wow amazing ok okay',
    html: `<p><b>You're welcome!</b> Happy exploring. Ask again any time.</p>`,
  },
];
