/**
 * Everything people say, grouped by situation.
 * `{name}` and similar words are filled in by `say()`.
 */
export const LINES = {
  // ---- The boss ---------------------------------------------------------
  bossArrives: ['Good morning, team! Why is it so quiet? WHY IS IT SO QUIET?', 'I am here! You may all look busy now.'],
  bossWork: ['Let me reply-all to this...', 'Synergy. Yes. More synergy.', 'Where is the "undo" on this thing?', 'Forty-seven unread emails. Forty-eight. Forty-nine...'],
  bossPhone: ['Yes sir. No sir. Three bags full, sir.', 'We are like a family here. A family with deadlines.', 'Yes, the report is ready. Almost ready. Nearly started.', 'Of course I know what "cloud" means. It is... fluffy.'],
  bossFiles: ['Hmm. This graph is going down. Turn it upside down. Perfect.', 'Who approved the budget for biscuits?', 'I will read this tomorrow. Like yesterday.'],
  bossDrink: ['Aah. Tea. The only thing here that works.', 'Now THIS is a strong performer.'],
  bossRelax: ['Five minutes. Even CEOs take five minutes.', 'If I close my eyes, it is called strategy.'],
  bossPatrol: ['Let me see who is working and who is "working".', 'I want to see typing. FAST typing.', 'Is that solitaire?', 'Time for a surprise inspection. SURPRISE!', 'I can smell laziness from here.'],
  bossTalk: ['{name}, is the report done?', '{name}! Good posture. Keep it up.', 'What are we working on, {name}? Good. Do it faster.', '{name}, I need this yesterday. Actually, last week.'],
  bossInvestigate: ['What was that noise?', 'Something is going on over there...', 'I heard that!', 'Hello? Who is there?'],
  bossNothing: ['Hmm. Must have been the wind. Indoors.', 'Nothing here. Suspiciously nothing.', 'I am watching you, printer.'],
  bossSuspicious: ['You there... what are you doing?', 'Hmmmm.', 'Why do you look so innocent?', 'I am watching you, {name}.'],
  bossHunt: ['Somebody did this. And I will FIND them.', 'WHO WAS IN MY CABIN?', 'Nobody move! Except to keep working!', 'I know that laugh!'],
  bossCatch: ['AHA! CAUGHT YOU, {name}!', '{name}! MY CABIN! NOW! ...No wait, you were already in my cabin!', 'I KNEW it was you, {name}! It is ALWAYS you!', 'So THIS is what I pay you for, {name}?!'],
  bossRepeat: ['Again, {name}? AGAIN?!', '{name}, I am going to laminate your warning letters.'],
  bossListen: ['Hmm? A question? Make it quick.', 'You want to talk about... fonts?', 'Interesting. Is this going to take long?', 'Why are you telling ME about your cousin\'s wedding?'],
  bossListenEnd: ['That is five minutes I will never get back.', 'Good chat. Please never do that again.'],
  bossCold: ['Brrr!'],
  bossMeeting: ['Meeting! Everybody! NOW! It could have been an email, but I like your faces.', 'Emergency meeting! The agenda is a surprise. Even to me.'],
  bossMeetingTalk: ['Let us take this offline. We are already offline.', 'I have only forty-two slides.', 'Any questions? No? Good. I also have no answers.', 'We need to think outside the box. Who moved my box?'],
  bossDrinkServed: ['For me? How thoughtful. How... suspicious.', 'Finally, somebody who understands leadership.'],
  bossRunning: ['NO RUNNING IN THE OFFICE!', 'Is there a fire? No? Then WALK!'],
  bossNoTea: ['Where is my tea?! It is four minutes late!'],

  // ---- Players nearby -------------------------------------------------------
  playerDistract: ['Sir, quick question. What is our vision?', 'Sir, is a hot dog a sandwich? Asking for the client.', 'Sir, how do I convert a PDF into... a different PDF?', 'Sir, my cousin has a start-up idea...'],
  playerCaught: ['I can explain!', 'It was like this when I got here!', 'I was... testing security?', 'Sir, funny story...'],

  // ---- Coworkers ---------------------------------------------------------------
  work: ['Just one more cell...', 'Ctrl+S. Ctrl+S. Ctrl+S.', 'Why did I say "let me check"? Now I have to check.', 'Per my last email... which nobody read.', 'If this formula works I am taking the day off.'],
  workSerious: ['Silence, please. I am formatting.', 'Deadlines do not meet themselves.', 'I have a spreadsheet for my spreadsheets.'],
  workKavya: ['Done! What else? WHAT ELSE?', 'I finished next month. Can I start next year?', 'I colour-coded the colour codes.'],
  sleep: ['Zzz... approved... zzz...', 'Zzz... five more minutes, mummy...', 'Zzz... no more meetings...'],
  wakeUp: ['HUH? I was reading! With my eyes closed!', 'The answer is 42! ...What was the question?'],
  phoneCall: ['Hello? HELLO? Can you hear me? I can hear you. Can YOU hear me?', 'Let us circle back on circling back.', 'You are on mute. No, YOU are on mute.', 'I will send you a mail to schedule a call about the mail.'],
  lost: ['Excuse me, which door is the office?', 'Is this the pantry? This is not the pantry.', 'I have walked past this plant four times.', 'Everybody looks so confident here. How?'],
  askHelp: ['How do I print on both sides?', 'What is the Wi-Fi password? "password"? No, what IS it?', 'Is it always this... loud?'],
  pantry: ['Four biscuits is a balanced breakfast.', 'I am not on a break. I am hydrating professionally.', 'Best meeting room in the building, this pantry.'],
  water: ['Hydration is my cardio.'],
  window: ['Look at that crow. No deadlines. Living the dream.', 'One day I will open a café by the sea.'],
  dance: ['This is my "file saved successfully" dance.', 'Nobody saw that. Okay, everybody saw that.'],
  print: ['Please print. Please. I will be nice to you.', 'Why does it want CYAN? The page is black and white!'],
  impress: ['Sir! I made a chart about your charts!', 'Sir, I came in on Sunday. To water the plants. And the data.'],
  coldAc: ['Who set the AC to "penguin"?', 'I can see my emails freezing.'],
  hotAc: ['Is it hot, or is it just my deadline?'],

  // ---- Reactions to mischief -------------------------------------------------------
  witness_laugh: ['HAHAHA! Oh no. Oh yes. HAHAHA!', 'I saw nothing. I laughed at nothing. Beautiful.', 'You are my favourite person here.'],
  witness_ignore: ['Not my circus, not my monkeys.', 'I did not see that. I do not get paid enough to see that.', '...Anyway.'],
  witness_ask: ['Um, what are you doing there?', 'Is that... allowed?', 'Is this part of the training?'],
  witness_warn: ['Careful! The boss is around!', 'Psst! Not now! He walks like a cat!', 'Child, crouch behind the desks. That is how we did it in 1998.'],
  witness_scold: ['Some of us are WORKING here.', 'I will pretend I did not see that. ONCE.'],
  witness_report: ['I am telling Sir about this.', 'This goes in my weekly report!', 'Sir needs to know. Immediately.'],
  witness_panic: ['OH NO OH NO OH NO! WE ARE ALL GOING TO GET FIRED!', 'I SAW NOTHING! I SAW EVERYTHING! AAAAH!'],
  witness_gossip: ['Oh my god. OH my god. Everyone needs to hear this.', 'I am not a gossip, BUT...'],
  witness_help: ['Go, go, go! I will keep him busy!', 'Leave it to me. I will ask him about cricket.'],
  reportToBoss: ['Sir! {name} is up to something in the {place}!', 'Sir, I do not like to complain, but {name}...'],
  reportStopped: ['You brought me a snack? ...Report? What report?', 'Fine. FINE. But you owe me.'],
  bossComing: ['BOSS! BOSS! BOSS!', 'He is coming! Look busy!', 'Code red! Code TIE!'],
  bribeThanks: ['For me? You are officially my favourite.', 'I saw nothing. I taste everything.', 'Mmm. My loyalty is now yours until lunch.'],
  chatReply: ['Oh hi {name}! Busy? Me too. Very. Obviously.', '{name}! Did you hear? No? Me neither. But something is going on.', 'Hi {name}. Weekend plans? Mine is sleep.'],
  hint: ['Psst. When he is on the phone, he does not turn around.', 'Crouch behind the desks and he cannot see you.', 'He forgives people who are typing. Sit at your desk when he looks for you.', 'The reception bell can be heard all the way from his cabin.', 'A samosa closes many mouths.', 'Call his desk phone and he runs back to the cabin.'],
  trickedNews: ['Really?! I must tell somebody!', 'WHAT? Are you serious? Sit down. Tell me everything.'],

  // ---- People from the other companies ------------------------------------------------
  neighbourHello: ['Hi {name}! Lost? Everybody gets lost here.', 'Hello! Sorry, I have a call in... now.', 'Oh, 324! The office with the shouting!', 'Nice to see you, {name}. Did you bring biscuits?', 'Is it lunch yet? My stomach has a meeting.', 'You work for the man with the moustache? Be strong.'],
  neighbourWork: ['Ship it. No, wait. Ship it. No, wait.', 'Who renamed the file to "final_final_7"?', 'It works on my laptop. So we will ship my laptop.', 'Our Wi-Fi is fast today. Nobody breathe.', 'I need a break from my break.', 'Can somebody water the plant? Can somebody BUY a plant?', 'The client wants it bigger. And smaller.', 'I have nine tabs playing music and I cannot find the tenth.'],
  neighbourPantry: ['The tea here is the only perk.', 'I came for water. I am leaving with six biscuits.', 'If you stand near the fridge, people tell you everything.', 'Do not tell my boss that I am here. He is also here.'],
  neighbourPhone: ['Mummy, I am in a meeting. Yes, I ate.', 'Yes, I am on my way. I am almost there. What is the address?', 'No, the OTHER Rahul.', 'Hello? You are breaking up. We are breaking up?', 'Can we do four thirty? Or never? Never is good.'],
  neighbourMeeting: ['So who is taking notes?', 'This is meeting one of eleven.', 'Let us make a plan to plan the plan.', 'Next slide, please. Next. Next. Go back.', 'I agree with what nobody said.'],
  neighbourWitness: ['Not our company, not our problem.', 'Is that... normal in your office?', 'I saw nothing. We share the Wi-Fi, not the trouble.', 'Your boss will love that. Ha! No, he will not.', 'And I thought WE were a strange company.'],
  neighbourChair: ['Excuse me... that is my chair.', 'Hello? I work here. I think. Is this my desk?', 'You look busy. Shall I just... stand?'],
  neighbourBossCabin: ['The loud one? In his cabin. We can hear him from here.', 'He went into his cabin and closed the door. Enjoy it.'],
  neighbourBossNear: ['He is RIGHT THERE. Be quiet!', 'Look behind you. Slowly.'],
  neighbourBossAway: ['The moustache? {place}, a moment ago.', 'I saw him in the {place}. He looked angry. Or hungry.', 'Try the {place}. Actually, do not.'],
  neighbourManager: ['Do you have an appointment? Me neither.', 'I am the boss here. It is mostly emails.', 'Your boss and I play golf. He loses. He is very loud about it.'],
  neighbourManagerWork: ['We are disrupting the industry. Which industry? All of them.', 'Yes. No. Maybe. Let me check with my people. I have no people.', 'I need this on one page. One SMALL page.', 'My door is always open. It is broken.'],
  neighbourReception: ['Welcome to The Beehive! Please do not ring the bell for fun.', 'Hi {name}! Your parcel is here. It is moving. Please take it.', 'Visitors sign here. And here. And here.'],
  neighbourReceptionWork: ['The Beehive, good morning! ...No, we do not sell honey.', 'Please hold. I will also hold.', 'Third floor, twenty-eight companies, one kettle.'],
  neighbourGuard: ['ID card? ...Fine. But next time.', 'I see everything. Except what happened yesterday.', 'Nobody passes. Except everybody.', 'Good morning. Good evening. I do both shifts.'],
  neighbourCleaner: ['Wet floor! WET FLOOR!', 'I just cleaned there. Walk on the ceiling.', 'Twenty-eight offices, and everybody eats over the keyboard.'],
  neighbourCourier: ['Parcel for... "Kevin"? Nobody is Kevin? Again?', 'Sign here! Anything! Draw a cat!', 'This one says "fragile". I heard it after I dropped it.'],

  // ---- The peon --------------------------------------------------------------------
  peonBrew: ['Ginger, cardamom, and a little gossip.', 'Good tea cannot be rushed. Bad managers can wait.'],
  peonServe: ['Tea, tea, hot tea!', 'Careful, it is hotter than the boss\'s temper.', 'One cutting chai, special for you.', 'Drink. You look like Monday.'],
  peonBoss: ['Sir, your tea. Extra strong, like your voice.', 'Sir, tea. I did not read any of your papers. Nice graphs, though.'],
  peonCollect: ['Finished? Good. Even the biscuit crumbs, I see.', 'Empty cup, full heart.'],
  peonBreak: ['Twenty years here. I have outlasted nine printers.', 'My knees know the weather better than the TV.'],
  peonWarn: ['Sir is coming this side. I only said that to the wall.', 'I saw nothing. But my tray saw everything.'],
  peonMisled: ['For {name} first? Today everybody has a new system. Fine.', 'Oh? Change of plan? Tea does not mind.'],
  peonBreakfast: ['Breakfast! Samosas! One each, Bunty. ONE.', 'Sir, breakfast. Extra chutney, less shouting please.'],

  // ---- Events ---------------------------------------------------------------------------
  hrArrives: ['Surprise wellness check! Is everybody well? You there, are you WELL?', 'Hello team! HR is just here to... observe.'],
  hrTalk: ['Please rate your happiness from 4 to 5.', 'Remember: we are a family. Families fill in forms.', 'Your chair is not ergonomic. Neither is your attitude.'],
  drill: ['This is a drill! Walk, do not run! Leave the biscuits!', 'Finally, some exercise.'],
  urgentTask: ['{name}! URGENT! Can you carry this to the printer? My whole career depends on it!'],
  birthday: ['Cake in the pantry! It is SOMEBODY\'S birthday! Probably!'],
};

/** Short talks between two coworkers. Lines alternate between the starter and the friend. */
export const CONVERSATIONS = [
  ['Any plans for the weekend?', 'Sleep. Then a nap. Then rest.', 'Ambitious.'],
  ['Did you see the boss\'s new tie?', 'The one with the parrots?', 'I thought those were spreadsheets.'],
  ['The AC is too cold today.', 'I am typing in gloves.', 'I thought you were a goalkeeper.'],
  ['Can you help me with this file?', 'Have you tried turning it off and on?', 'It is a paper file.'],
  ['I heard we are getting a raise.', 'Who said that?', 'I did. Just now. To feel something.'],
  ['Is it Friday yet?', 'It is Tuesday.', 'Do not say things like that before tea.'],
  ['I sent you the document.', 'Which one? "Final", "Final final" or "Final use this one"?', '"Final use this one 2".'],
  ['Who ate my lunch?', 'What was in it?', 'Now I know it was you.'],
  ['The client wants it "more blue".', 'It is already blue.', 'More. Blue.'],
  ['My chair squeaks.', 'Mine tilts.', 'Together we are one good chair.'],
  ['He called a meeting about having fewer meetings.', 'How long was it?', 'Two hours.'],
  ['Did you finish the training video?', 'I pressed play.', 'Same.'],
];

/** Boss announcements the player can make from reception. */
export const ANNOUNCEMENTS = [
  'Attention please. Free samosas at reception. This is not a drill.',
  'Would the owner of a blue scooter please stop singing to it.',
  'Good news! Today is officially Half Day! Bad news: it is the second half.',
  'The boss is requested at reception. A very small, very angry client is waiting.',
];

/** Fill {words} in a line. */
export const fill = (line, words = {}) => line.replace(/\{(\w+)\}/g, (match, key) => words[key] ?? match);
