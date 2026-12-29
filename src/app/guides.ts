import type { Section } from "./legal";
export interface Guide { id: string; title: string; summary: string; sections: Section[] }

/** Short explanations, kept inside the app so they can be read without a connection. Facts only, never what to buy. */
export const GUIDES: Guide[] = [
  { id: "what-is-crypto", title: "What a cryptoasset is", summary: "Coins, tokens and blockchains in plain words", sections: [
    { title: "A shared record", text: ["A blockchain is a record of who holds what, copied across many computers. New entries are added in blocks, and changing old ones is made very difficult by design. No bank keeps the record."] },
    { title: "Coins and tokens", text: ["A coin, such as bitcoin or ether, runs on its own blockchain. A token is issued on someone else's. Anyone can create a token, so a name and a logo say nothing about whether it is worth anything."] },
    { title: "Where the price comes from", text: ["The price is whatever buyers and sellers agree at that moment. Most cryptoassets have no profits, rent or interest behind them, which is one reason prices can move so far and so fast."] } ] },
  { id: "scams", title: "How to spot a crypto scam", summary: "The warning signs and what to do", sections: [
    { title: "Common signs", text: ["Someone promises a profit, or says there is no risk.", "You are rushed, or told to keep it secret.", "A stranger, a new online friend or a famous face in an advert tells you where to put your money.", "You are asked to pay a fee or tax before you can take your money out.", "You are asked to install software that lets someone see or control your screen."] },
    { title: "Never share these", text: ["Your wallet's recovery phrase, private keys, passwords or sign-in codes. No genuine company needs them, and that includes us."] },
    { title: "Check first", text: ["The Financial Conduct Authority (FCA) publishes a register of authorised firms and a warning list of firms to avoid. Type its address, fca.org.uk, into your browser yourself. Don't follow a link you were sent."] },
    { title: "If it has happened", text: ["Contact your bank straight away, using the number on your card, then report it to the police. Be careful of anyone who offers to recover your money for a fee. That is often the same scam again."] } ] },
  { id: "volatility", title: "Why prices move so much", summary: "What volatility means for you", sections: [
    { title: "Large moves are normal", text: ["Falls of more than half have happened several times, even among the largest coins. Smaller coins often move further, and some have lost all their value."] },
    { title: "What moves prices", text: ["News, changes in the law, problems at an exchange, large holders buying or selling, and borrowed money being called in can all play a part. Often nobody can say for certain, which is why our alerts state what happened and what isn't known."] },
    { title: "Percentages can mislead", text: ["After a 50% fall, a price must rise 100% to get back to where it began."] } ] },
  { id: "wallets", title: "Exchanges and wallets", summary: "Who holds the coins, and what can go wrong", sections: [
    { title: "On an exchange", text: ["The company holds the coins for you. If it fails, is hacked or freezes withdrawals, you could wait a long time or lose them."] },
    { title: "In your own wallet", text: ["You hold the keys, so you don't depend on a company. If you lose the recovery phrase, or someone else sees it, nobody can get the coins back."] },
    { title: "Sending coins", text: ["Payments normally can't be reversed. A wrong address or the wrong network can mean the coins are gone."] } ] },
  { id: "tax", title: "Crypto and UK tax", summary: "When tax may be due, and what to keep", sections: [
    { title: "More than selling for pounds", text: ["For Capital Gains Tax, HMRC counts selling a cryptoasset, swapping one for another, spending it, and giving it away (other than to a husband, wife or civil partner) as disposals. A gain can be taxable even if you never turned it back into pounds."] },
    { title: "Income", text: ["Coins received from work, mining or staking can be taxed as income."] },
    { title: "Records", text: ["Keep the date, type and number of coins, value in pounds, and fees for every transaction. Exchanges may not keep them for you."] },
    { title: "Get the current rules", text: ["Rates and allowances change. See gov.uk or ask a qualified tax adviser about your own position."] } ] },
  { id: "reading-signals", title: "How to read a market alert", summary: "What our alerts say, and what they don't", sections: [
    { title: "What they are", text: ["A market alert says that something measurable and unusual has happened to a coin, with the figures, their sources and the time. The same rules decide what counts as unusual for every coin, whether it rises or falls."] },
    { title: "What they aren't", text: ["An alert isn't a prediction, and it isn't an instruction to buy or sell. By the time you read it, the price may have changed again."] },
    { title: "High, low and volume", text: ["A new high or low compares the price with a stated earlier period. A volume alert means more was traded than usual. It doesn't say who was trading or why."] },
    { title: "Signs of demand and pressure", text: ["Alerts from our research desk show the readings that point each way, with the usual limit of each. A longer list on one side doesn't mean the price will go that way."] },
    { title: "Levels and similar days", text: ["Levels are places the price has been, or the range that option prices imply. They aren't targets. Similar days show what followed in the past, often from only a few cases, and the next one can be different."] } ] },
];
