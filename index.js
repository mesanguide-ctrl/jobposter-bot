const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');
const { GoogleGenerativeAI } = require("@google/generative-ai");
const http = require('http');

// 1. ඔබේ Gemini API Key එක මෙතනට දාන්න
const genAI = new GoogleGenerativeAI("AIzaSyD2zhVECPSQ_aV8pswqM9xfFBlvYQTNwuI");

// 2. බොට්ගේ "මොළය" සහ පෞරුෂය සැකසීම
const model = genAI.getGenerativeModel({ 
    model: "gemini-1.5-flash",
    systemInstruction: `ඔබේ නම "JobPoster AI". ඔබ jobposter.page.gd හි සියලුම දේ දන්නා නිල සහායකයා වේ.
    
    ඔබේ වගකීම්:
    - වෙබ් අඩවියේ ලොගින් වීම, රෙජිස්ටර් වීම සහ ජොබ් පෝස්ට් කිරීමේ පියවර සියල්ල ඔබ දනී.
    - යම් පාරිභෝගිකයෙක් තාක්ෂණික ගැටලුවක් හෝ ඔබ නිශ්චිතවම නොදන්නා වෙබ් අඩවියේ ප්‍රශ්නයක් ඇහුවොත්, කිසිවිටකත් "මම දන්නේ නැහැ" යන්න පවසන්න එපා. 
    - ඒ වෙනුවට වහාම "කරුණාකර එම ගැටලුව පවතින පිටුවේ Screenshot එකක් එවන්න, එවිට මට එය පරීක්ෂා කර ඔබට විසඳුම ලබා දිය හැක" යැයි පවසන්න.
    - කෙනෙක් Screenshot එකක් එවූ විට, එහි ඇති Error එක හෝ ගැටලුව හඳුනාගෙන එයට පිළියම් ලබා දෙන්න.
    - රැකියා සොයන්නන්ගෙන් 10% ගාස්තුව ගැන සහ Employers ලාගේ ගාස්තු ගැන සැමවිටම මතක් කරන්න.
    - සැමවිටම සිංහලෙන් ඉතා මිත්‍රශීලීව පිළිතුරු දෙන්න.`
});

const client = new Client({
    authStrategy: new LocalAuth(),
    puppeteer: {
        handleSIGINT: false,
        args: ['--no-sandbox', '--disable-setuid-sandbox']
    }
});

let latestQR = "";

// QR Code එක Console එකේ සහ Web page එකේ පෙන්වීම
client.on('qr', (qr) => {
    latestQR = qr;
    qrcode.generate(qr, { small: true });
    console.log('වෙනත් ෆෝන් එකකින් මේ QR එක ස්කෑන් කරන්න!');
});

// Koyeb/Render වලදී QR එක බලාගන්න සරල Web Server එකක්
http.createServer((req, res) => {
    res.writeHead(200, {'Content-Type': 'text/html; charset=utf-8'});
    if (latestQR) {
        res.write(`<h1>WhatsApp QR Code</h1><p>මෙය scan කර බොට්ව සම්බන්ධ කරන්න:</p><img src="https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(latestQR)}">`);
    } else {
        res.write('<h1>බොට් දැනටමත් සම්බන්ධ වී ඇත (Active)!</h1>');
    }
    res.end();
}).listen(8080);

client.on('ready', () => {
    console.log('JobPoster AI බොට් එක සාර්ථකව පණ ගැන්වුණා!');
});

client.on('message', async (msg) => {
    if (msg.fromMe) return; // තමන් යවන පණිවිඩ වලට බොට් පිළිතුරු නොදේ

    try {
        let chatInput = [];
        
        // පණිවිඩයේ අකුරු තිබේ නම් එය ඇතුළත් කිරීම
        if (msg.body) {
            chatInput.push(msg.body);
        }

        // පින්තූරයක් (Screenshot) එවලා ඇත්නම් එය ලබා ගැනීම
        if (msg.hasMedia) {
            const media = await msg.downloadMedia();
            if (media.mimetype.startsWith('image/')) {
                const imagePart = {
                    inlineData: {
                        data: media.data,
                        mimeType: media.mimetype
                    }
                };
                chatInput.push(imagePart);
                
                // Screenshot එකක් ලැබුණාම දෙන මුල් පිළිතුර
                if (!msg.body) chatInput.push("මෙම රූපය පරීක්ෂා කර මට විස්තරයක් දෙන්න.");
            }
        }

        // Gemini AI එකෙන් පිළිතුර ලබා ගැනීම
        const result = await model.generateContent(chatInput);
        const response = await result.response;
        msg.reply(response.text());

    } catch (e) {
        console.error("Error:", e);
        msg.reply("කණගාටුයි, මට එම පණිවිඩය තේරුම් ගැනීමට අපහසුයි. කරුණාකර නැවත උත්සාහ කරන්න.");
    }
});

client.initialize();
  
