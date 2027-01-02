/**
 * Everything people say, grouped by situation.
 *
 * Every line is also recorded (see tools/voices). `{name}` and `{place}` are filled in when it is
 * said, and only the sentence around them has to be recorded for every name and place. So keep
 * that sentence short: '{name}! Is the report done?', not 'Is the report done today, {name}?'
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
  bossPhoneTrick: ['Hello? Hello?! ...Who is breathing? WHO IS BREATHING?'],
  bossTalk: ['{name}! Is the report done?', '{name}! Good posture. Keep it up.', '{name}! What are we working on? Good. Do it faster.', '{name}! I need this yesterday. Actually, last week.'],
  bossInvestigate: ['What was that noise?', 'Something is going on over there...', 'I heard that!', 'Hello? Who is there?'],
  bossNothing: ['Hmm. Must have been the wind. Indoors.', 'Nothing here. Suspiciously nothing.', 'I am watching you, printer.'],
  bossSuspicious: ['You there... what are you doing?', 'Hmmmm.', 'Why do you look so innocent?', '{name}! I am watching you.'],
  bossHunt: ['Somebody did this. And I will FIND them.', 'WHO WAS IN MY CABIN?', 'Nobody move! Except to keep working!', 'I know that laugh!'],
  bossCatch: ['{name}! AHA! CAUGHT YOU!', '{name}! MY CABIN! NOW! ...No wait, you were already in my cabin!', '{name}! I KNEW it was you! It is ALWAYS you!', '{name}! So THIS is what I pay you for?!'],
  bossRepeat: ['{name}! Again? AGAIN?!', '{name}! I am going to laminate your warning letters.'],
  bossListen: ['Hmm? A question? Make it quick.', 'You want to talk about... fonts?', 'Interesting. Is this going to take long?', 'Why are you telling ME about your cousin\'s wedding?'],
  bossListenEnd: ['That is five minutes I will never get back.', 'Good chat. Please never do that again.'],
  bossInspection: ['Screen inspection! Hands off the mouse!'],
  bossMeeting: ['Meeting! Everybody! NOW! It could have been an email, but I like your faces.', 'Emergency meeting! The agenda is a surprise. Even to me.'],
  bossMeetingTalk: ['Let us take this offline. We are already offline.', 'I have only forty-two slides.', 'Any questions? No? Good. I also have no answers.', 'We need to think outside the box. Who moved my box?'],
  bossDrinkServed: ['For me? How thoughtful. How... suspicious.', 'Finally, somebody who understands leadership.'],
  bossRunning: ['NO RUNNING IN THE OFFICE!', 'Is there a fire? No? Then WALK!'],
  bossNoTea: ['Where is my tea?! It is four minutes late!'],
  bossWashroom: ['The only room in this office without a meeting.', 'Even leaders need a moment.', 'Who bought this paper? It is from OUR printer!'],

  // ---- Players nearby -------------------------------------------------------
  playerDistract: ['Sir, quick question. What is our vision?', 'Sir, is a hot dog a sandwich? Asking for the client.', 'Sir, how do I convert a PDF into... a different PDF?', 'Sir, my cousin has a start-up idea...'],
  playerCaught: ['I can explain!', 'It was like this when I got here!', 'I was... testing security?', 'Sir, funny story...'],
  playerMisdirect: ['Shankar bhai! Serve {name} first today!'],
  playerNews: ['Psst! I heard the boss sings in the lift. In Italian.'],
  playerTour: ['Come, I will show you around! Totally official tour.'],
  playerWires: ['{name}! Somebody is looking for you. It sounded important.'],
  playerBlame: ['It was not me! It was THEM! I saw everything!'],
  emote_wave: ['Hi!', 'Hello, hello!'],
  emote_laugh: ['HAHAHA!', 'HAHAHA! Oh, that is good.'],
  emote_cheer: ['Yes! Yes! Yes!', 'Woohoo!'],
  emote_facepalm: ['Oh no. No, no, no.'],
  emote_point: ['Look! Over there!'],
  emote_highFive: ['High five!'],

  // ---- Coworkers ---------------------------------------------------------------
  work: ['Just one more cell...', 'Ctrl+S. Ctrl+S. Just in case.', 'Why did I say "let me check"? Now I have to check.', 'Per my last email... which nobody read.', 'If this formula works I am taking the day off.'],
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
  ownChair: ['That is my chair! I have the cushion receipt!'],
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
  reportToBoss: ['Sir! Somebody is up to something! {name}! In {place}!', 'Sir, I do not like to complain, but... {name}! Again!'],
  reportStopped: ['You brought me a snack? ...Report? What report?', 'Fine. FINE. But you owe me.'],
  bossComing: ['BOSS! BOSS! BOSS!', 'He is coming! Look busy!', 'Code red! Code TIE!'],
  bribeThanks: ['For me? You are officially my favourite.', 'I saw nothing. I taste everything.', 'Mmm. My loyalty is now yours until lunch.'],
  chatReply: ['{name}! Hi! Busy? Me too. Very. Obviously.', '{name}! Did you hear? No? Me neither. But something is going on.', '{name}! Any weekend plans? Mine is sleep.'],
  hint: ['Psst. When he is on the phone, he does not turn around.', 'Crouch behind the desks and he cannot see you.', 'He forgives people who are typing. Sit at your desk when he looks for you.', 'The reception bell can be heard all the way from his cabin.', 'A samosa closes many mouths.', 'Call his desk phone and he runs back to the cabin.'],
  trickedNews: ['Really?! I must tell somebody!', 'WHAT? Are you serious? Sit down. Tell me everything.'],
  trickedWait: ['Me? Who? Where? ...I will wait right here.'],
  tourStart: ['A tour! Finally somebody explains something!'],
  tourStop: ['Wow, so THIS is where the magic happens!', 'I am writing all of this down.', 'Is this really on the training list?'],

  // ---- The toy hammer -------------------------------------------------------------------
  ouch: ['Ouch, ouch, ouch!', 'Ouch! My head!', 'Hey! What was that for?', 'Ouch! Who does that?!'],
  dizzy: ['I can see stars. Nice ones.', 'Who am I? And where is my stapler?', 'Is it Friday already?'],
  hitBack: ['Oh, now it is ON!', 'I have a hammer too!', 'Come here, you!'],
  hitBackDone: ['There! Now we are even.', 'How do YOU like it?'],
  bossBonked: ['I see stars! Are they on the payroll?', 'Mummy? I do not want to go to the office today.', 'Who let all these birds in?', 'Did the ceiling just resign?'],
  bossHelmetOn: ['WHO WAS THAT?! From now on, I wear a helmet!', 'Somebody hit me! With a TOY! Where is my helmet?'],
  bossHelmetStays: ['AGAIN?! This helmet stays on. Even in the shower!', 'Twice in one day! I will sleep in this helmet!'],
  bossHelmetGone: ['Why is my head so cold? MY HELMET!', 'Who took my helmet?! It was brand new!'],
  bossGivesUp: ['Enough! I give up! Half day for everybody!'],
  bossWasHit: ['{name}! You hit me! With a TOY!', '{name}! Is THIS how you ask for a raise?!'],
  bossHelmet: ['{name}! Ha! HELMET!', '{name}! Nice try! I came prepared!'],
  peonHit: ['Twenty years here, and I never spill a drop.', 'Child, the pantry door hits harder than that.'],
  neighbourHit: ['We share the Wi-Fi, not the hammers!', 'I am telling my boss about this. He is also afraid of yours.'],

  // ---- In the washroom ------------------------------------------------------------------
  washroomSeat: ['I do my best thinking here.', 'Level twelve. Do not disturb.', 'No paper? NO PAPER?!', 'The Wi-Fi in here is excellent.'],
  washroomBusy: ['Occupied!', 'Somebody is in here!', 'One minute! Maybe ten.'],
  washroomSorry: ['Sorry! Sorry!', 'Oh! I heard nothing.'],
  washroomWait: ['Hurry up in there! I had three teas!', 'I can wait. I cannot wait.'],
  washroomMirror: ['Looking good. Looking promotable.', 'Who is this tired person? Oh. Me.', 'You can do this. It is only Monday.'],

  // ---- People from the other companies ------------------------------------------------
  neighbourHello: ['Hi! Lost? Everybody gets lost here.', 'Hello! Sorry, I have a call in... now.', 'Oh, 324! The office with the shouting!', 'Nice to see you. Did you bring biscuits?', 'Is it lunch yet? My stomach has a meeting.', 'You work for the man with the moustache? Be strong.'],
  neighbourWork: ['Ship it. No, wait. Ship it. No, wait.', 'Who renamed the file to "final_final_7"?', 'It works on my laptop. So we will ship my laptop.', 'Our Wi-Fi is fast today. Nobody breathe.', 'I need a break from my break.', 'Can somebody water the plant? Can somebody BUY a plant?', 'The client wants it bigger. And smaller.', 'I have nine tabs playing music and I cannot find the tenth.'],
  neighbourPantry: ['The tea here is the only perk.', 'I came for water. I am leaving with six biscuits.', 'If you stand near the fridge, people tell you everything.', 'Do not tell my boss that I am here. He is also here.'],
  neighbourPhone: ['Mummy, I am in a meeting. Yes, I ate.', 'Yes, I am on my way. I am almost there. What is the address?', 'No, the OTHER Rahul.', 'Hello? You are breaking up. We are breaking up?', 'Can we do four thirty? Or never? Never is good.'],
  neighbourMeeting: ['So who is taking notes?', 'This is meeting one of eleven.', 'Let us make a plan to plan the plan.', 'Next slide, please. Next. Next. Go back.', 'I agree with what nobody said.'],
  neighbourWitness: ['Not our company, not our problem.', 'Is that... normal in your office?', 'I saw nothing. We share the Wi-Fi, not the trouble.', 'Your boss will love that. Ha! No, he will not.', 'And I thought WE were a strange company.'],
  neighbourChair: ['Excuse me... that is my chair.', 'Hello? I work here. I think. Is this my desk?', 'You look busy. Shall I just... stand?'],
  neighbourBossCabin: ['The loud one? In his cabin. We can hear him from here.', 'He went into his cabin and closed the door. Enjoy it.'],
  neighbourBossNear: ['He is RIGHT THERE. Be quiet!', 'Look behind you. Slowly.'],
  neighbourBossAway: ['The moustache? In {place}! A moment ago.', 'In {place}! He looked angry. Or hungry.', 'In {place}! Actually, do not go there.'],
  neighbourManager: ['Do you have an appointment? Me neither.', 'I am the boss here. It is mostly emails.', 'Your boss and I play golf. He loses. He is very loud about it.'],
  neighbourManagerWork: ['We are disrupting the industry. Which industry? All of them.', 'Yes. No. Maybe. Let me check with my people. I have no people.', 'I need this on one page. One SMALL page.', 'My door is always open. It is broken.'],
  neighbourReception: ['Welcome to The Beehive! Please do not ring the bell for fun.', 'Hello! Your parcel is here. It is moving. Please take it.', 'Visitors sign here. And here. And here.'],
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
  peonMisled: ['First {name}? Today everybody has a new system. Fine.', 'Oh? Change of plan? Tea does not mind.'],
  peonTeaReady: ['Tea is ready! Hot tea in the pantry! First come, first served!'],
  peonBreakfast: ['Breakfast! Samosas! One each, Bunty. ONE.', 'Sir, breakfast. Extra chutney, less shouting please.'],

  // ---- Events ---------------------------------------------------------------------------
  hrArrives: ['Surprise wellness check! Is everybody well? You there, are you WELL?', 'Hello team! HR is just here to... observe.'],
  hrTalk: ['Please rate your happiness from 4 to 5.', 'Remember: we are a family. Families fill in forms.', 'Your chair is not ergonomic. Neither is your attitude.'],
  hrHandbook: ['{name}! Is that in the employee handbook? It is NOT.'],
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

/** Two colleagues who both think that the other one was looking for them. */
export const CONFUSION = ['You were looking for me?', 'No, YOU were looking for me.', 'Why would I look for me?', 'I will send you a calendar invite about this.'];

/** Announcements a player can make at reception. */
export const ANNOUNCEMENTS = [
  'Attention please. Free samosas at reception. This is not a drill.',
  'Would the owner of a blue scooter please stop singing to it.',
  'Good news! Today is officially Half Day! Bad news: it is the second half.',
  'The boss is requested at reception. A very small, very angry client is waiting.',
];

/** What players can shout at each other with one tap. */
export const QUICK_MESSAGES = ['BOSS IS COMING!', 'DISTRACT HIM!', 'HIDE!', 'GO TO THE PANTRY!', 'I GOT CAUGHT!', 'PRANK READY!', '3, 2, 1, GO!', 'NICE ONE!'];

/** How a group of lines is said. Groups that are not listed here are normal talk. */
export const MOODS = {
  bossPhoneTrick: 'angry', bossInvestigate: 'suspicious', bossSuspicious: 'suspicious', bossHunt: 'angry', bossCatch: 'angry', bossRepeat: 'angry',
  bossRunning: 'angry', bossNoTea: 'angry', bossInspection: 'angry', bossMeeting: 'angry', hrHandbook: 'suspicious',
  witness_panic: 'scared', witness_report: 'angry', reportToBoss: 'angry', reportStopped: 'happy', bribeThanks: 'happy', trickedNews: 'happy', tourStart: 'happy',
  bossComing: 'scared', birthday: 'happy', sleep: 'sleepy', wakeUp: 'surprised', washroomBusy: 'shout', washroomWait: 'shout', urgentTask: 'shout', peonTeaReady: 'shout',
  ouch: 'surprised', dizzy: 'sleepy', hitBack: 'angry', hitBackDone: 'happy', neighbourHit: 'angry',
  bossBonked: 'sleepy', bossHelmetOn: 'angry', bossHelmetStays: 'angry', bossHelmetGone: 'angry', bossGivesUp: 'angry', bossWasHit: 'angry', bossHelmet: 'angry',
  emote_wave: 'happy', emote_laugh: 'happy', emote_cheer: 'shout', emote_point: 'shout', emote_highFive: 'happy',
};
